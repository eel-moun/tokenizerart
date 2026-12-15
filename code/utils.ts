/** Helpers shared by the scripts. */

import { TokenAccountNotFoundError } from "@solana/spl-token";
import { Keypair, PublicKey } from "@solana/web3.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** Loads the wallet created by "solana-keygen new". Its key stays outside the repository. */
export function loadWallet(): Keypair {
  const keyFile = path.join(os.homedir(), ".config/solana/id.json");
  if (!fs.existsSync(keyFile)) throw new Error(`No keypair at ${keyFile}. Run "solana-keygen new".`);
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(keyFile, "utf8"))));
}

/** The NFT address given on the command line. */
export function nftArgument(): PublicKey {
  if (!process.argv[2]) throw new Error("Give the NFT address: npm run <command> -- <NFT address>");
  return new PublicKey(process.argv[2]);
}

/** Runs a script. Any failure is printed as one readable line, with exit code 1. */
export function run(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    const message =
      error instanceof TokenAccountNotFoundError
        ? "Account not found on devnet: wrong address?"
        : error instanceof Error ? error.message : String(error);
    console.error(`Error: ${message}`);
    process.exit(1);
  });
}
