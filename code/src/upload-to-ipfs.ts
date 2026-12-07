/**
 * Stores the artwork and its metadata on IPFS, the distributed file network.
 *
 * On IPFS a file is addressed by its content identifier (CID), a fingerprint
 * computed from the file's bytes. Nobody can swap the file behind a CID:
 * different bytes would give a different CID. That is what makes it suitable
 * for an NFT whose link is written on-chain once and for all.
 *
 * The files are "pinned" (kept available) through Pinata, a pinning service
 * with a free plan. Two uploads happen, in this order:
 *  1. the image, which gives the image CID;
 *  2. the metadata JSON, which contains the image link and therefore can only
 *     be built after step 1.
 *
 * Usage: PINATA_JWT=<your token> npm run upload
 * Writes mint/metadata.json and mint/ipfs.json.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTWORK_PNG_PATH,
  METADATA_JSON_PATH,
  NFT_CONFIG,
  getIpfsGateway,
} from "./config.js";
import { buildOffChainMetadata } from "./metadata.js";
import { runScript, writeIpfsRecord } from "./wallet.js";

/** Pinata's file upload endpoint (API v3). */
const PINATA_UPLOAD_URL = "https://uploads.pinata.cloud/v3/files";

/**
 * Pins one file to public IPFS and returns its CID.
 *
 * @param pinataJwt API token of the Pinata account. Read from the environment
 *                  by the caller; it is never written to disk or logged.
 */
export async function pinFileToIpfs(
  fileContent: Uint8Array,
  fileName: string,
  mimeType: string,
  pinataJwt: string,
): Promise<string> {
  const form = new FormData();
  const fileBlob = new Blob([new Uint8Array(fileContent)], { type: mimeType });
  form.append("file", fileBlob, fileName);
  // Without this field Pinata keeps the file private, off the IPFS network.
  form.append("network", "public");

  const response = await fetch(PINATA_UPLOAD_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${pinataJwt}` },
    body: form,
  });
  if (!response.ok) {
    throw new Error(
      `Pinata refused the upload of ${fileName} ` +
        `(HTTP ${response.status}): ${await response.text()}`,
    );
  }

  const body = (await response.json()) as { data?: { cid?: string } };
  const cid = body.data?.cid;
  if (!cid) {
    throw new Error(`Pinata's answer for ${fileName} contains no CID.`);
  }
  return cid;
}

async function main(): Promise<void> {
  const pinataJwt = process.env.PINATA_JWT;
  if (!pinataJwt) {
    throw new Error(
      "PINATA_JWT is not set. Create a free API key on https://pinata.cloud " +
        "and export its JWT before running this script.",
    );
  }
  if (!fs.existsSync(ARTWORK_PNG_PATH)) {
    throw new Error("Artwork not found. Run generate-art first.");
  }

  const gateway = getIpfsGateway();

  console.log("Pinning the image...");
  const imageCid = await pinFileToIpfs(
    fs.readFileSync(ARTWORK_PNG_PATH),
    path.basename(ARTWORK_PNG_PATH),
    "image/png",
    pinataJwt,
  );
  const imageUri = `${gateway}${imageCid}`;
  console.log(`Image:    ${imageUri}`);

  // The metadata file is saved in the repository exactly as it is uploaded,
  // so a reviewer can compare the two.
  const metadataText =
    JSON.stringify(buildOffChainMetadata(NFT_CONFIG, imageUri), null, 2) + "\n";
  fs.writeFileSync(METADATA_JSON_PATH, metadataText);

  console.log("Pinning the metadata...");
  const metadataCid = await pinFileToIpfs(
    new TextEncoder().encode(metadataText),
    path.basename(METADATA_JSON_PATH),
    "application/json",
    pinataJwt,
  );
  const metadataUri = `${gateway}${metadataCid}`;
  console.log(`Metadata: ${metadataUri}`);

  writeIpfsRecord({
    imageCid,
    imageUri,
    metadataCid,
    metadataUri,
    pinnedAt: new Date().toISOString(),
  });
  console.log("Recorded in mint/ipfs.json");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runScript(main);
}
