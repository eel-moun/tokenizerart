/**
 * Deploys the NFT: creates its account and writes its metadata on it, in one
 * transaction. Afterwards nobody can edit the metadata, and the deployer keeps
 * only the right to mint, which mintNft() uses once and revokes.
 *
 * On Solana an NFT is not a contract: it is a "mint" account managed by the
 * standard, audited Token-2022 program.
 */

import {
  ExtensionType, LENGTH_SIZE, TOKEN_2022_PROGRAM_ID as TOKEN_2022, TYPE_SIZE,
  createInitializeMetadataPointerInstruction, createInitializeMintInstruction, getMintLen,
} from "@solana/spl-token";
import {
  createInitializeInstruction, createUpdateAuthorityInstruction, pack,
} from "@solana/spl-token-metadata";
import { Keypair, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import { NFT, connection } from "./config.js";

export async function createNft(deployer: Keypair) {
  // A fresh address for the NFT. Its key signs the creation, then is discarded.
  const mint = Keypair.generate();
  const nft = mint.publicKey;
  const authority = deployer.publicKey;

  // The account is created with room for the mint only. The program appends
  // the metadata later, so its rent is paid now too.
  const space = getMintLen([ExtensionType.MetadataPointer]);
  const metadataSize = pack({ ...NFT, mint: nft, updateAuthority: authority, additionalMetadata: [] }).length;
  const lamports = await connection.getMinimumBalanceForRentExemption(
    space + TYPE_SIZE + LENGTH_SIZE + metadataSize,
  );

  const transaction = new Transaction().add(
    // 1. Allocate the NFT's account, owned by the Token-2022 program.
    SystemProgram.createAccount({
      fromPubkey: authority, newAccountPubkey: nft, space, lamports, programId: TOKEN_2022,
    }),
    // 2. The metadata lives on the NFT itself. The pointer has no authority,
    //    so nobody can ever redirect it.
    createInitializeMetadataPointerInstruction(nft, null, nft, TOKEN_2022),
    // 3. 0 decimals: the token cannot be split. The deployer may mint;
    //    the freeze authority is null, so nobody can ever freeze the NFT.
    createInitializeMintInstruction(nft, 0, authority, null, TOKEN_2022),
    // 4. Name, symbol and link to the metadata file on IPFS.
    createInitializeInstruction({
      programId: TOKEN_2022, metadata: nft, updateAuthority: authority,
      mint: nft, mintAuthority: authority, ...NFT,
    }),
    // 5. Revoke the metadata authority: name and link are final.
    createUpdateAuthorityInstruction({
      programId: TOKEN_2022, metadata: nft, oldAuthority: authority, newAuthority: null,
    }),
  );

  const signature = await sendAndConfirmTransaction(connection, transaction, [deployer, mint]);
  return { nft, signature };
}
