/**
 * Reads the NFT's state from the blockchain and checks every property this
 * project promises, then downloads the metadata file the NFT points to and
 * checks that it agrees. Anyone can run it: it needs no key.
 *
 * Usage: npm run verify
 */

import {
  TOKEN_2022_PROGRAM_ID,
  getMetadataPointerState,
  getMint,
  getTokenMetadata,
} from "@solana/spl-token";
import { Connection, PublicKey } from "@solana/web3.js";
import { fileURLToPath } from "node:url";
import { ARTIST_FIELD, NFT_CONFIG, type NftConfig } from "./config.js";
import type { OffChainMetadata } from "./metadata.js";
import { ownerOf } from "./owner-of.js";
import { connectToCluster, resolveMintAddress, runScript } from "./wallet.js";

export interface VerificationCheck {
  description: string;
  passed: boolean;
  /** What was actually found. */
  observed: string;
}

/** An unset authority is reported by the libraries as null, undefined or the all-zero key. */
function isRevoked(authority: PublicKey | null | undefined): boolean {
  return !authority || authority.equals(PublicKey.default);
}

function describeAuthority(authority: PublicKey | null | undefined): string {
  return isRevoked(authority) ? "none" : authority!.toBase58();
}

/** True for "ipfs://<cid>" links and for gateway links ("https://host/ipfs/<cid>"). */
export function isIpfsUri(uri: string): boolean {
  return /^ipfs:\/\/\w{46,}/.test(uri) || /^https:\/\/[^/]+\/ipfs\/\w{46,}/.test(uri);
}

/** Compares the on-chain NFT with the expected configuration. */
export async function verifyNft(
  connection: Connection,
  mintAddress: PublicKey,
  expected: NftConfig,
): Promise<VerificationCheck[]> {
  const mint = await getMint(
    connection,
    mintAddress,
    "confirmed",
    TOKEN_2022_PROGRAM_ID,
  );
  const metadata = await getTokenMetadata(connection, mintAddress);
  const metadataPointer = getMetadataPointerState(mint);

  const onChainArtist = metadata?.additionalMetadata.find(
    ([field]) => field === ARTIST_FIELD,
  )?.[1];

  return [
    {
      description: "Supply is exactly 1 (one-of-one)",
      passed: mint.supply === 1n,
      observed: String(mint.supply),
    },
    {
      description: "Decimals are 0 (the token cannot be split)",
      passed: mint.decimals === 0,
      observed: String(mint.decimals),
    },
    {
      description: "Mint authority is revoked (no second copy can be minted)",
      passed: isRevoked(mint.mintAuthority),
      observed: describeAuthority(mint.mintAuthority),
    },
    {
      description: "Freeze authority is absent (the NFT cannot be frozen)",
      passed: isRevoked(mint.freezeAuthority),
      observed: describeAuthority(mint.freezeAuthority),
    },
    {
      description: "Metadata update authority is revoked (metadata is final)",
      passed: metadata !== null && isRevoked(metadata.updateAuthority),
      observed: describeAuthority(metadata?.updateAuthority),
    },
    {
      description: "Metadata pointer has no authority and points to the mint",
      passed:
        metadataPointer !== null &&
        isRevoked(metadataPointer.authority) &&
        metadataPointer.metadataAddress?.equals(mintAddress) === true,
      observed: `authority ${describeAuthority(metadataPointer?.authority)}`,
    },
    {
      description: `Name is "${expected.name}" and contains 42`,
      passed: metadata?.name === expected.name && expected.name.includes("42"),
      observed: metadata?.name ?? "?",
    },
    {
      description: `Artist is "${expected.artist}"`,
      passed: onChainArtist === expected.artist,
      observed: onChainArtist ?? "?",
    },
    {
      description: "Metadata URI points to IPFS",
      passed: metadata !== null && isIpfsUri(metadata.uri),
      observed: metadata?.uri ?? "?",
    },
  ];
}

/** Compares the downloaded metadata file with the expected configuration. */
export function verifyOffChainMetadata(
  offChainMetadata: Partial<OffChainMetadata>,
  expected: NftConfig,
): VerificationCheck[] {
  return [
    {
      description: "Off-chain name matches the on-chain name",
      passed: offChainMetadata.name === expected.name,
      observed: offChainMetadata.name ?? "?",
    },
    {
      description: "Off-chain artist matches the on-chain artist",
      passed: offChainMetadata.artist === expected.artist,
      observed: offChainMetadata.artist ?? "?",
    },
    {
      description: "Image is stored on IPFS",
      passed: isIpfsUri(offChainMetadata.image ?? ""),
      observed: offChainMetadata.image ?? "?",
    },
  ];
}

function printChecks(checks: VerificationCheck[]): void {
  for (const check of checks) {
    const status = check.passed ? "PASS" : "FAIL";
    console.log(`[${status}] ${check.description} (found: ${check.observed})`);
  }
}

async function main(): Promise<void> {
  const { connection, cluster } = connectToCluster();
  const mintAddress = resolveMintAddress();

  console.log(`Network: ${cluster}`);
  console.log(`NFT:     ${mintAddress.toBase58()}`);
  console.log(`Owner:   ${(await ownerOf(connection, mintAddress)).toBase58()}\n`);

  const onChainChecks = await verifyNft(connection, mintAddress, NFT_CONFIG);
  printChecks(onChainChecks);

  // Follow the on-chain link, exactly as a wallet or an explorer would.
  const metadata = await getTokenMetadata(connection, mintAddress);
  if (!metadata) throw new Error("\nThe NFT has no on-chain metadata.");
  const response = await fetch(metadata.uri);
  if (!response.ok) {
    throw new Error(
      `\nCould not download ${metadata.uri} (HTTP ${response.status}).`,
    );
  }
  const offChainMetadata = (await response.json()) as Partial<OffChainMetadata>;
  const offChainChecks = verifyOffChainMetadata(offChainMetadata, NFT_CONFIG);
  printChecks(offChainChecks);

  if ([...onChainChecks, ...offChainChecks].some((check) => !check.passed)) {
    throw new Error("\nVerification failed.");
  }
  console.log(`\nAll checks passed. Image: ${offChainMetadata.image}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runScript(main);
}
