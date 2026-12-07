/**
 * End-to-end tests against a local validator.
 *
 * Start one first, in another terminal:  solana-test-validator --reset
 * To run against another test network instead, set TEST_RPC_URL.
 *
 * The tests mint a real NFT on that local chain, then try to break each
 * promise (mint a second copy, freeze, rename, steal) and expect the chain
 * to refuse.
 */

import {
  TOKEN_2022_PROGRAM_ID,
  createFreezeAccountInstruction,
  createMintToInstruction,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { createUpdateFieldInstruction } from "@solana/spl-token-metadata";
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { ARTIST_FIELD, NFT_CONFIG } from "../src/config.js";
import { mintNft, type MintedNft } from "../src/mint-nft.js";
import { ownerOf } from "../src/owner-of.js";
import { transferNft } from "../src/transfer.js";
import { verifyNft } from "../src/verify.js";

const connection = new Connection(
  process.env.TEST_RPC_URL ?? "http://127.0.0.1:8899",
  "confirmed",
);

/** A well-formed IPFS link. Nothing is downloaded during these tests. */
const TEST_METADATA_URI =
  "https://gateway.pinata.cloud/ipfs/bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy";

const artist = Keypair.generate();
const collector = Keypair.generate();

let nft: MintedNft;

async function fundWithTestSol(wallet: PublicKey): Promise<void> {
  const airdropSignature = await connection.requestAirdrop(
    wallet,
    LAMPORTS_PER_SOL,
  );
  const latestBlockhash = await connection.getLatestBlockhash();
  await connection.confirmTransaction({
    signature: airdropSignature,
    ...latestBlockhash,
  });
}

before(async () => {
  // Fund two throwaway wallets with test SOL, then mint the NFT once.
  await fundWithTestSol(artist.publicKey);
  await fundWithTestSol(collector.publicKey);

  nft = await mintNft(
    connection,
    artist,
    artist.publicKey,
    NFT_CONFIG,
    TEST_METADATA_URI,
  );
});

test("the minted NFT passes every on-chain verification check", async () => {
  const checks = await verifyNft(connection, nft.mintAddress, NFT_CONFIG);
  const failed = checks.filter((check) => !check.passed);
  assert.deepEqual(failed, []);
});

test("ownerOf returns the wallet the NFT was minted to", async () => {
  const owner = await ownerOf(connection, nft.mintAddress);
  assert.equal(owner.toBase58(), artist.publicKey.toBase58());
});

test("minting a second copy is refused, even for the minter", async () => {
  const mintAnother = new Transaction().add(
    createMintToInstruction(
      nft.mintAddress,
      nft.recipientTokenAccount,
      artist.publicKey,
      1n,
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
  );
  await assert.rejects(
    sendAndConfirmTransaction(connection, mintAnother, [artist]),
  );
});

test("freezing the NFT is refused, even for the minter", async () => {
  const freeze = new Transaction().add(
    createFreezeAccountInstruction(
      nft.recipientTokenAccount,
      nft.mintAddress,
      artist.publicKey,
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
  );
  await assert.rejects(sendAndConfirmTransaction(connection, freeze, [artist]));
});

for (const field of ["name", "uri", ARTIST_FIELD]) {
  test(`changing the metadata field "${field}" is refused, even for the minter`, async () => {
    const change = new Transaction().add(
      createUpdateFieldInstruction({
        programId: TOKEN_2022_PROGRAM_ID,
        metadata: nft.mintAddress,
        updateAuthority: artist.publicKey,
        field,
        value: "Changed 42",
      }),
    );
    await assert.rejects(
      sendAndConfirmTransaction(connection, change, [artist]),
    );
  });
}

test("a wallet that does not own the NFT cannot transfer it", async () => {
  // The collector signs, but the NFT sits in the artist's token account.
  const theft = transferNft(
    connection,
    collector,
    nft.mintAddress,
    Keypair.generate().publicKey,
  );
  await assert.rejects(theft);
  assert.equal(
    (await ownerOf(connection, nft.mintAddress)).toBase58(),
    artist.publicKey.toBase58(),
  );
});

test("the owner can transfer the NFT, and ownerOf follows it", async () => {
  await transferNft(connection, artist, nft.mintAddress, collector.publicKey);
  assert.equal(
    (await ownerOf(connection, nft.mintAddress)).toBase58(),
    collector.publicKey.toBase58(),
  );

  // The previous owner's token account is closed: nothing is left behind.
  const artistTokenAccount = getAssociatedTokenAddressSync(
    nft.mintAddress,
    artist.publicKey,
    false,
    TOKEN_2022_PROGRAM_ID,
  );
  assert.equal(await connection.getAccountInfo(artistTokenAccount), null);
});

test("the new owner can transfer it back, the previous owner no longer can", async () => {
  await assert.rejects(
    transferNft(connection, artist, nft.mintAddress, Keypair.generate().publicKey),
  );
  await transferNft(connection, collector, nft.mintAddress, artist.publicKey);
  assert.equal(
    (await ownerOf(connection, nft.mintAddress)).toBase58(),
    artist.publicKey.toBase58(),
  );
});

test("an NFT can be minted directly to another wallet", async () => {
  const recipient = Keypair.generate().publicKey;
  const gift = await mintNft(
    connection,
    artist,
    recipient,
    NFT_CONFIG,
    TEST_METADATA_URI,
  );
  assert.equal(
    (await ownerOf(connection, gift.mintAddress)).toBase58(),
    recipient.toBase58(),
  );
});
