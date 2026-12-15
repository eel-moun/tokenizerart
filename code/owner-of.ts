/**
 * Returns the wallet that owns the NFT, like ERC-721's ownerOf().
 *
 * The NFT's unit sits in a token account, and that account names its owner.
 * Public RPC servers refuse to search token accounts by mint, so the account
 * is found in the NFT's latest transaction (minting or transferring it), then
 * read in its current state.
 */

import { TOKEN_2022_PROGRAM_ID as TOKEN_2022, getAccount } from "@solana/spl-token";
import { PublicKey } from "@solana/web3.js";
import { connection } from "./config.js";

export async function ownerOf(nft: PublicKey): Promise<PublicKey> {
  const signatures = await connection.getSignaturesForAddress(nft, { limit: 20 });
  const latest = signatures.find((entry) => entry.err === null);
  const transaction =
    latest && (await connection.getParsedTransaction(latest.signature, { maxSupportedTransactionVersion: 0 }));

  // The network records every token balance as it stood after the transaction.
  const balance = transaction?.meta?.postTokenBalances?.find(
    (entry) => entry.mint === nft.toBase58() && entry.uiTokenAmount.amount === "1",
  );
  const holder = balance && transaction?.transaction.message.accountKeys[balance.accountIndex]?.pubkey;
  if (!holder) throw new Error(`No owner found for ${nft.toBase58()}. Has it been minted?`);

  const account = await getAccount(connection, holder, "confirmed", TOKEN_2022);
  if (account.amount !== 1n) throw new Error("The NFT has left its last known account.");
  return account.owner;
}
