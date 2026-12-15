/**
 * Mints the NFT's single unit to the deployer's wallet and revokes the mint
 * authority in the same transaction, so the supply stays at 1 forever. Only
 * the deployer can do it, and only once.
 */

import {
  AuthorityType, TOKEN_2022_PROGRAM_ID as TOKEN_2022,
  createAssociatedTokenAccountIdempotentInstruction, createMintToInstruction,
  createSetAuthorityInstruction, getAssociatedTokenAddressSync, getMint,
} from "@solana/spl-token";
import { Keypair, PublicKey, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { connection } from "./config.js";

export async function mintNft(deployer: Keypair, nft: PublicKey) {
  const owner = deployer.publicKey;

  // Checked first, so a refused mint gives a clear message, not a failed transaction.
  const { mintAuthority } = await getMint(connection, nft, "confirmed", TOKEN_2022);
  if (!mintAuthority) throw new Error("Already minted: the supply is fixed at 1.");
  if (!mintAuthority.equals(owner)) {
    throw new Error(`Only the deployer (${mintAuthority.toBase58()}) can mint this NFT.`);
  }

  // The wallet's token account for this NFT: it will hold the single unit.
  const holder = getAssociatedTokenAddressSync(nft, owner, false, TOKEN_2022);

  const transaction = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(owner, holder, owner, nft, TOKEN_2022),
    createMintToInstruction(nft, holder, owner, 1, [], TOKEN_2022),
    // Nobody can mint again: this is what makes the token non-fungible.
    createSetAuthorityInstruction(nft, owner, AuthorityType.MintTokens, null, [], TOKEN_2022),
  );
  return sendAndConfirmTransaction(connection, transaction, [deployer]);
}
