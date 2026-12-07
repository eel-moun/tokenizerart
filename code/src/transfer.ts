/**
 * Gives the NFT to another wallet. Only the current owner can do this: the
 * network checks the signature against the owner of the token account.
 *
 * Usage: npm run transfer -- <recipient wallet address>
 * The sender is the keypair at OWNER_KEYPAIR_PATH; it must own the NFT.
 */

import {
  TOKEN_2022_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createCloseAccountInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { fileURLToPath } from "node:url";
import { ownerOf } from "./owner-of.js";
import {
  connectToCluster,
  loadOwnerKeypair,
  resolveMintAddress,
  runScript,
} from "./wallet.js";

/**
 * Transfers the NFT from `currentOwner` to `recipient`.
 *
 * Creates the recipient's token account first if it does not exist yet (the
 * sender pays its small rent deposit), then closes the sender's now-empty
 * token account, which refunds the deposit the sender paid for it.
 */
export async function transferNft(
  connection: Connection,
  currentOwner: Keypair,
  mintAddress: PublicKey,
  recipient: PublicKey,
): Promise<string> {
  if (recipient.equals(currentOwner.publicKey)) {
    throw new Error("The recipient already owns this NFT.");
  }

  const senderTokenAccount = getAssociatedTokenAddressSync(
    mintAddress,
    currentOwner.publicKey,
    false,
    TOKEN_2022_PROGRAM_ID,
  );
  // allowOwnerOffCurve = true so that program-owned wallets can receive too.
  const recipientTokenAccount = getAssociatedTokenAddressSync(
    mintAddress,
    recipient,
    true,
    TOKEN_2022_PROGRAM_ID,
  );

  const transaction = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(
      currentOwner.publicKey,
      recipientTokenAccount,
      recipient,
      mintAddress,
      TOKEN_2022_PROGRAM_ID,
    ),
    // "Checked" transfer: the mint and decimals (0) are stated, and the
    // program rejects the transfer if they do not match the token account.
    createTransferCheckedInstruction(
      senderTokenAccount,
      mintAddress,
      recipientTokenAccount,
      currentOwner.publicKey,
      1n,
      0,
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
    createCloseAccountInstruction(
      senderTokenAccount,
      currentOwner.publicKey,
      currentOwner.publicKey,
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
  );

  return sendAndConfirmTransaction(connection, transaction, [currentOwner]);
}

async function main(): Promise<void> {
  const recipientArgument = process.argv[2];
  if (!recipientArgument) {
    throw new Error("Usage: npm run transfer -- <recipient wallet address>");
  }
  const recipient = new PublicKey(recipientArgument);

  const { connection, cluster } = connectToCluster();
  const currentOwner = loadOwnerKeypair();
  const mintAddress = resolveMintAddress();

  // The network would refuse a transfer signed by a non-owner anyway. This
  // check only replaces its low-level error with a readable one.
  const actualOwner = await ownerOf(connection, mintAddress);
  if (!actualOwner.equals(currentOwner.publicKey)) {
    throw new Error(
      `${currentOwner.publicKey.toBase58()} does not own this NFT. ` +
        `Its owner is ${actualOwner.toBase58()}.`,
    );
  }

  console.log(`Network: ${cluster}`);
  console.log(`NFT:     ${mintAddress.toBase58()}`);
  console.log(`From:   ${currentOwner.publicKey.toBase58()}`);
  console.log(`To:      ${recipient.toBase58()}`);

  const transactionSignature = await transferNft(
    connection,
    currentOwner,
    mintAddress,
    recipient,
  );
  console.log(`Transaction: ${transactionSignature}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runScript(main);
}
