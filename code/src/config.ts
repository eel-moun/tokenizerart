/**
 * Single source of truth for the NFT's parameters and the network settings.
 *
 * Everything in NFT_CONFIG is written on-chain when the NFT is minted. After
 * that none of it can be changed, because every authority is revoked.
 */

import { clusterApiUrl } from "@solana/web3.js";
import { fileURLToPath } from "node:url";
import path from "node:path";
import os from "node:os";

/** Parameters that define the NFT. */
export interface NftConfig {
  /** Display name. The 42 subject requires it to contain "42" and a title. */
  name: string;
  /** Short ticker shown by wallets and explorers. */
  symbol: string;
  /** Artist's name. The 42 subject requires it to be the student's login. */
  artist: string;
  /** Text shown under the image by wallets and explorers. */
  description: string;
}

export const NFT_CONFIG: NftConfig = {
  name: "42 Constellation",
  symbol: "42ART",
  artist: "eel-moun",
  description:
    "The number 42 drawn as a constellation in a night sky. A one-of-one " +
    "artwork made for the 42 TokenizeArt project. It has no monetary value " +
    "and exists only on Solana devnet.",
};

/** Key under which the artist's name is stored in the on-chain metadata. */
export const ARTIST_FIELD = "artist";

/** Networks this project is allowed to talk to. Mainnet is deliberately absent. */
const RPC_URLS = {
  localnet: "http://127.0.0.1:8899",
  devnet: clusterApiUrl("devnet"),
} as const;

export type Cluster = keyof typeof RPC_URLS;

/**
 * Reads the target network from SOLANA_CLUSTER (default: devnet).
 * Any other value, including "mainnet-beta", is rejected: the subject forbids
 * real money, so the scripts refuse to run anywhere but a test network.
 */
export function getCluster(): Cluster {
  const requested = process.env.SOLANA_CLUSTER ?? "devnet";
  if (requested !== "localnet" && requested !== "devnet") {
    throw new Error(
      `Unsupported SOLANA_CLUSTER "${requested}". Allowed: localnet, devnet.`,
    );
  }
  return requested;
}

export function getRpcUrl(cluster: Cluster): string {
  return RPC_URLS[cluster];
}

/**
 * Path of the owner's keypair file. It lives outside the repository by default
 * (the Solana CLI's standard location) so it cannot be committed by accident.
 */
export function getOwnerKeypairPath(): string {
  const configured =
    process.env.OWNER_KEYPAIR_PATH ?? "~/.config/solana/id.json";
  return configured.startsWith("~")
    ? path.join(os.homedir(), configured.slice(1))
    : path.resolve(configured);
}

/**
 * HTTP gateway used to turn an IPFS content identifier (CID) into a link a
 * browser can open. The CID alone identifies the file: any gateway serves the
 * same bytes, so this choice only affects convenience, not integrity.
 */
export function getIpfsGateway(): string {
  const gateway = process.env.IPFS_GATEWAY ?? "https://gateway.pinata.cloud/ipfs/";
  return gateway.endsWith("/") ? gateway : `${gateway}/`;
}

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);

/** Folder holding the artwork, its metadata and the IPFS record. */
export const MINT_FOLDER = path.join(repositoryRoot, "mint");

export const ARTWORK_SVG_PATH = path.join(MINT_FOLDER, "42-constellation.svg");
export const ARTWORK_PNG_PATH = path.join(MINT_FOLDER, "42-constellation.png");
export const METADATA_JSON_PATH = path.join(MINT_FOLDER, "metadata.json");

/** File where the IPFS identifiers of the image and metadata are recorded. */
export const IPFS_RECORD_PATH = path.join(MINT_FOLDER, "ipfs.json");

/** File where the minted NFT's address and transaction are recorded. */
export const DEPLOYMENT_RECORD_PATH = path.join(
  repositoryRoot,
  "deployment",
  "deployed.json",
);
