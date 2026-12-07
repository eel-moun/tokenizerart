/**
 * Tells who owns the NFT. This is the equivalent of ERC-721's ownerOf().
 * Anyone can run it: it only reads the blockchain and needs no key.
 *
 * Usage: npm run owner-of -- [NFT mint address]
 * Without an address, the NFT recorded in deployment/deployed.json is used.
 */

import {
  TOKEN_2022_PROGRAM_ID,
  TokenAccountNotFoundError,
  getAccount,
} from "@solana/spl-token";
import { Connection, PublicKey } from "@solana/web3.js";
import { fileURLToPath } from "node:url";
import { connectToCluster, resolveMintAddress, runScript } from "./wallet.js";

/** Upper bound on the number of token accounts followed, as a safety net. */
const MAX_ACCOUNTS_FOLLOWED = 64;

/**
 * Looks at the most recent successful transaction that involved `address`
 * and returns the token account that held the NFT once it was applied.
 * Returns null if no such transaction is found.
 */
async function findHolderAfterLatestTransaction(
  connection: Connection,
  address: PublicKey,
  mintAddress: PublicKey,
): Promise<PublicKey | null> {
  // Newest first. A few are requested in case the latest ones failed.
  const signatures = await connection.getSignaturesForAddress(address, {
    limit: 20,
  });
  const latestSuccess = signatures.find((entry) => entry.err === null);
  if (!latestSuccess) return null;

  const transaction = await connection.getParsedTransaction(
    latestSuccess.signature,
    { maxSupportedTransactionVersion: 0 },
  );
  // The network records every token balance as it stood after the transaction.
  const holderBalance = transaction?.meta?.postTokenBalances?.find(
    (balance) =>
      balance.mint === mintAddress.toBase58() &&
      balance.uiTokenAmount.amount === "1",
  );
  if (!transaction || !holderBalance) return null;

  const holderAccount =
    transaction.transaction.message.accountKeys[holderBalance.accountIndex];
  return holderAccount ? holderAccount.pubkey : null;
}

/**
 * Returns the wallet that currently owns the NFT.
 *
 * On Solana the mint account does not store its owner. The NFT's single unit
 * sits in a token account, and that token account names the wallet it belongs
 * to. Finding the owner therefore means finding that token account.
 *
 * Public RPC servers refuse the calls that search token accounts by mint, so
 * the account is located through the transaction history instead:
 *  1. the latest transaction involving the mint tells which token account
 *     held the NFT at that point;
 *  2. that account is read. If it holds the NFT now, its owner is the answer;
 *  3. otherwise the NFT has moved on: the account's own latest transaction
 *     tells where it went, and step 2 is repeated.
 *
 * The history is only used to locate the account. The answer itself always
 * comes from the account's current state (step 2), never from past data.
 */
export async function ownerOf(
  connection: Connection,
  mintAddress: PublicKey,
): Promise<PublicKey> {
  let candidate = await findHolderAfterLatestTransaction(
    connection,
    mintAddress,
    mintAddress,
  );

  for (let followed = 0; candidate && followed < MAX_ACCOUNTS_FOLLOWED; followed++) {
    try {
      const tokenAccount = await getAccount(
        connection,
        candidate,
        "confirmed",
        TOKEN_2022_PROGRAM_ID,
      );
      if (tokenAccount.mint.equals(mintAddress) && tokenAccount.amount === 1n) {
        return tokenAccount.owner;
      }
    } catch (error) {
      // A closed account simply means the NFT has left it.
      if (!(error instanceof TokenAccountNotFoundError)) throw error;
    }

    const nextCandidate = await findHolderAfterLatestTransaction(
      connection,
      candidate,
      mintAddress,
    );
    // Same account again: its history does not say where the NFT went.
    candidate = nextCandidate?.equals(candidate) ? null : nextCandidate;
  }

  throw new Error(
    `Could not find the owner of ${mintAddress.toBase58()}. ` +
      "Check that it is an NFT minted by this project on this network.",
  );
}

async function main(): Promise<void> {
  const mintArgument = process.argv[2];
  const mintAddress = mintArgument
    ? new PublicKey(mintArgument)
    : resolveMintAddress();

  const { connection, cluster } = connectToCluster();
  const owner = await ownerOf(connection, mintAddress);

  console.log(`Network: ${cluster}`);
  console.log(`NFT:     ${mintAddress.toBase58()}`);
  console.log(`Owner:   ${owner.toBase58()}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runScript(main);
}
