/**
 * Mints the NFT and gives up every privilege over it, in a single atomic
 * transaction.
 *
 * On Solana an NFT is an SPL token with three properties: zero decimals, a
 * supply of exactly one, and no mint authority (so a second copy can never be
 * created). This script creates such a token with its metadata, hands the one
 * unit to the recipient, then revokes the authorities.
 *
 * "Atomic" means the network applies all the steps or none of them. There is
 * no moment at which the NFT exists while more copies could still be minted.
 *
 * No custom on-chain program is deployed. The NFT is an account managed by
 * Solana's audited Token-2022 program, which is the SPL token standard.
 *
 * Usage: npm run mint-nft -- [recipient wallet address]
 * Without an address, the NFT is minted to the owner's own wallet.
 */

import {
  AuthorityType,
  ExtensionType,
  LENGTH_SIZE,
  TOKEN_2022_PROGRAM_ID,
  TYPE_SIZE,
  createAssociatedTokenAccountInstruction,
  createInitializeMetadataPointerInstruction,
  createInitializeMintInstruction,
  createMintToInstruction,
  createSetAuthorityInstruction,
  getAssociatedTokenAddressSync,
  getMintLen,
} from "@solana/spl-token";
import {
  createInitializeInstruction,
  createUpdateAuthorityInstruction,
  createUpdateFieldInstruction,
  pack,
  type TokenMetadata,
} from "@solana/spl-token-metadata";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { fileURLToPath } from "node:url";
import { ARTIST_FIELD, NFT_CONFIG, type NftConfig } from "./config.js";
import { assertValidNftConfig } from "./metadata.js";
import {
  connectToCluster,
  loadOwnerKeypair,
  readDeploymentRecord,
  readIpfsRecord,
  runScript,
  writeDeploymentRecord,
} from "./wallet.js";

export interface MintedNft {
  mintAddress: PublicKey;
  /** Token account that holds the NFT for the recipient. */
  recipientTokenAccount: PublicKey;
  transactionSignature: string;
}

/**
 * Mints the one-of-one NFT described by `nftConfig`.
 *
 * @param minter      Pays the fees and signs the mint. Holds the mint and
 *                    metadata authorities only inside this one transaction.
 * @param recipient   Wallet that receives the NFT and becomes its owner.
 * @param metadataUri Link to the off-chain JSON description (on IPFS).
 */
export async function mintNft(
  connection: Connection,
  minter: Keypair,
  recipient: PublicKey,
  nftConfig: NftConfig,
  metadataUri: string,
): Promise<MintedNft> {
  assertValidNftConfig(nftConfig);
  if (metadataUri.trim() === "") {
    throw new Error("The metadata URI must not be empty.");
  }

  // A fresh address for the NFT. Its secret key is only needed to sign the
  // creation and is discarded afterwards: it grants no power over the NFT.
  const mintKeypair = Keypair.generate();
  const mintAddress = mintKeypair.publicKey;

  const metadata: TokenMetadata = {
    mint: mintAddress,
    updateAuthority: minter.publicKey,
    name: nftConfig.name,
    symbol: nftConfig.symbol,
    uri: metadataUri,
    additionalMetadata: [[ARTIST_FIELD, nftConfig.artist]],
  };

  // The account is allocated with room for the mint and its metadata pointer.
  // The metadata itself is appended by the token program, so we only prepay
  // the rent for it here.
  const mintAccountSize = getMintLen([ExtensionType.MetadataPointer]);
  const metadataSize = TYPE_SIZE + LENGTH_SIZE + pack(metadata).length;
  const rentLamports = await connection.getMinimumBalanceForRentExemption(
    mintAccountSize + metadataSize,
  );

  // allowOwnerOffCurve = true so that program-owned wallets can receive too.
  const recipientTokenAccount = getAssociatedTokenAddressSync(
    mintAddress,
    recipient,
    true,
    TOKEN_2022_PROGRAM_ID,
  );

  const transaction = new Transaction().add(
    // 1. Allocate the NFT's account.
    SystemProgram.createAccount({
      fromPubkey: minter.publicKey,
      newAccountPubkey: mintAddress,
      space: mintAccountSize,
      lamports: rentLamports,
      programId: TOKEN_2022_PROGRAM_ID,
    }),
    // 2. Declare that the metadata is stored on the mint itself. The pointer
    //    has no authority (null), so it can never be redirected elsewhere.
    createInitializeMetadataPointerInstruction(
      mintAddress,
      null,
      mintAddress,
      TOKEN_2022_PROGRAM_ID,
    ),
    // 3. Initialise the mint with zero decimals: the token is indivisible.
    //    Freeze authority is null: the NFT can never be frozen in a wallet.
    createInitializeMintInstruction(
      mintAddress,
      0,
      minter.publicKey,
      null,
      TOKEN_2022_PROGRAM_ID,
    ),
    // 4. Write the name, symbol and URI.
    createInitializeInstruction({
      programId: TOKEN_2022_PROGRAM_ID,
      metadata: mintAddress,
      updateAuthority: minter.publicKey,
      mint: mintAddress,
      mintAuthority: minter.publicKey,
      name: nftConfig.name,
      symbol: nftConfig.symbol,
      uri: metadataUri,
    }),
    // 5. Write the artist's name as an extra on-chain metadata field.
    createUpdateFieldInstruction({
      programId: TOKEN_2022_PROGRAM_ID,
      metadata: mintAddress,
      updateAuthority: minter.publicKey,
      field: ARTIST_FIELD,
      value: nftConfig.artist,
    }),
    // 6. Create the recipient's token account and mint the single unit into it.
    createAssociatedTokenAccountInstruction(
      minter.publicKey,
      recipientTokenAccount,
      recipient,
      mintAddress,
      TOKEN_2022_PROGRAM_ID,
    ),
    createMintToInstruction(
      mintAddress,
      recipientTokenAccount,
      minter.publicKey,
      1n,
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
    // 7. Revoke the mint authority: the supply is one, forever. This is what
    //    makes the token non-fungible.
    createSetAuthorityInstruction(
      mintAddress,
      minter.publicKey,
      AuthorityType.MintTokens,
      null,
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
    // 8. Revoke the metadata update authority: name, artist and URI are final.
    createUpdateAuthorityInstruction({
      programId: TOKEN_2022_PROGRAM_ID,
      metadata: mintAddress,
      oldAuthority: minter.publicKey,
      newAuthority: null,
    }),
  );

  const transactionSignature = await sendAndConfirmTransaction(
    connection,
    transaction,
    [minter, mintKeypair],
  );

  return { mintAddress, recipientTokenAccount, transactionSignature };
}

/** Finds the metadata link: NFT_METADATA_URI if set, otherwise the IPFS record. */
function resolveMetadataUri(): string {
  const fromEnvironment = process.env.NFT_METADATA_URI;
  if (fromEnvironment) return fromEnvironment;

  const ipfsRecord = readIpfsRecord();
  if (!ipfsRecord) {
    throw new Error(
      "No IPFS record found. Run upload first (it writes mint/ipfs.json) " +
        "or set NFT_METADATA_URI.",
    );
  }
  return ipfsRecord.metadataUri;
}

/** Command-line entry point: mints the configured NFT and records it. */
async function main(): Promise<void> {
  const existingRecord = readDeploymentRecord();
  if (existingRecord) {
    throw new Error(
      `An NFT is already recorded (${existingRecord.mintAddress}). ` +
        "Delete deployment/deployed.json if you really want to mint another.",
    );
  }

  const { connection, cluster } = connectToCluster();
  const minter = loadOwnerKeypair();
  const recipientArgument = process.argv[2];
  const recipient = recipientArgument
    ? new PublicKey(recipientArgument)
    : minter.publicKey;
  const metadataUri = resolveMetadataUri();

  console.log(`Network:   ${cluster}`);
  console.log(`Minter:    ${minter.publicKey.toBase58()}`);
  console.log(`Recipient: ${recipient.toBase58()}`);
  console.log(`Metadata:  ${metadataUri}`);
  console.log(`Minting "${NFT_CONFIG.name}" by ${NFT_CONFIG.artist}...`);

  const minted = await mintNft(
    connection,
    minter,
    recipient,
    NFT_CONFIG,
    metadataUri,
  );

  writeDeploymentRecord({
    network: cluster,
    mintAddress: minted.mintAddress.toBase58(),
    minterAddress: minter.publicKey.toBase58(),
    initialOwnerAddress: recipient.toBase58(),
    metadataUri,
    mintTransaction: minted.transactionSignature,
    mintedAt: new Date().toISOString(),
  });

  console.log(`NFT address: ${minted.mintAddress.toBase58()}`);
  console.log(`Transaction: ${minted.transactionSignature}`);
  console.log("Recorded in deployment/deployed.json");
}

// Run main() only when this file is executed directly, not when imported.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runScript(main);
}
