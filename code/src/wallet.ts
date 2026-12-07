/**
 * Shared helpers for the command-line scripts: network connection, owner
 * keypair loading, and reading/writing the records kept in the repository.
 */

import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import fs from "node:fs";
import {
  DEPLOYMENT_RECORD_PATH,
  IPFS_RECORD_PATH,
  getCluster,
  getOwnerKeypairPath,
  getRpcUrl,
  type Cluster,
} from "./config.js";

/** What is saved to deployment/deployed.json after a successful mint. */
export interface DeploymentRecord {
  network: Cluster;
  /** The NFT's address. On Solana every NFT is its own mint account. */
  mintAddress: string;
  /** Wallet that signed the mint and held the authorities during it. */
  minterAddress: string;
  /** Wallet that received the NFT when it was minted. */
  initialOwnerAddress: string;
  metadataUri: string;
  mintTransaction: string;
  mintedAt: string;
}

/** What is saved to mint/ipfs.json after the artwork is pinned to IPFS. */
export interface IpfsRecord {
  imageCid: string;
  imageUri: string;
  metadataCid: string;
  metadataUri: string;
  pinnedAt: string;
}

/** Opens a connection to the configured test network. */
export function connectToCluster(): { connection: Connection; cluster: Cluster } {
  const cluster = getCluster();
  const connection = new Connection(getRpcUrl(cluster), "confirmed");
  return { connection, cluster };
}

/** Loads the owner's keypair from disk. The secret key never leaves this process. */
export function loadOwnerKeypair(): Keypair {
  const keypairPath = getOwnerKeypairPath();
  if (!fs.existsSync(keypairPath)) {
    throw new Error(
      `No keypair found at ${keypairPath}. Create one with "solana-keygen new" ` +
        "or set OWNER_KEYPAIR_PATH.",
    );
  }
  const secretKeyBytes = JSON.parse(fs.readFileSync(keypairPath, "utf8"));
  return Keypair.fromSecretKey(Uint8Array.from(secretKeyBytes));
}

function readJsonFile<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

function writeJsonFile(filePath: string, content: unknown): void {
  fs.writeFileSync(filePath, JSON.stringify(content, null, 2) + "\n");
}

export function readDeploymentRecord(): DeploymentRecord | null {
  return readJsonFile<DeploymentRecord>(DEPLOYMENT_RECORD_PATH);
}

export function writeDeploymentRecord(record: DeploymentRecord): void {
  writeJsonFile(DEPLOYMENT_RECORD_PATH, record);
}

export function readIpfsRecord(): IpfsRecord | null {
  return readJsonFile<IpfsRecord>(IPFS_RECORD_PATH);
}

export function writeIpfsRecord(record: IpfsRecord): void {
  writeJsonFile(IPFS_RECORD_PATH, record);
}

/**
 * Finds the NFT's mint address: MINT_ADDRESS if set, otherwise the address
 * recorded by the last mint.
 */
export function resolveMintAddress(): PublicKey {
  const fromEnvironment = process.env.MINT_ADDRESS;
  if (fromEnvironment) return new PublicKey(fromEnvironment);

  const record = readDeploymentRecord();
  if (!record) {
    throw new Error(
      "No minted NFT found. Run mint-nft first or set MINT_ADDRESS.",
    );
  }
  return new PublicKey(record.mintAddress);
}

/** Runs a script's main function and reports failures with a non-zero exit code. */
export function runScript(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
