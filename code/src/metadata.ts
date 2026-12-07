/**
 * The NFT's metadata rules and its off-chain description file.
 *
 * The metadata lives in two places that must agree:
 *  - on-chain, on the mint account itself: name, symbol, artist and the URI;
 *  - off-chain, in a JSON file on IPFS that the URI points to: the same
 *    fields plus the description and the link to the image.
 */

import type { NftConfig } from "./config.js";

/** The JSON document wallets and explorers download to display the NFT. */
export interface OffChainMetadata {
  name: string;
  symbol: string;
  description: string;
  /** Artist's name (the 42 login). */
  artist: string;
  /** Link to the image, stored on IPFS. */
  image: string;
  /** Same information in the "traits" form most NFT viewers display. */
  attributes: { trait_type: string; value: string }[];
  properties: {
    category: "image";
    files: { uri: string; type: string }[];
  };
}

/**
 * Enforces the rules the 42 subject puts on the metadata. Called before
 * anything is uploaded or sent, so a wrong configuration can never be minted.
 */
export function assertValidNftConfig(nftConfig: NftConfig): void {
  if (!nftConfig.name.includes("42")) {
    throw new Error('The NFT name must contain "42".');
  }
  // What is left once "42" is removed must still contain a word: the title.
  const title = nftConfig.name.replace("42", "");
  if (!/\p{L}{2,}/u.test(title)) {
    throw new Error('The NFT name must contain a title in addition to "42".');
  }
  if (nftConfig.artist.trim() === "") {
    throw new Error("The artist name (42 login) must not be empty.");
  }
}

/** Builds the off-chain description of the NFT for a given image link. */
export function buildOffChainMetadata(
  nftConfig: NftConfig,
  imageUri: string,
): OffChainMetadata {
  assertValidNftConfig(nftConfig);
  return {
    name: nftConfig.name,
    symbol: nftConfig.symbol,
    description: nftConfig.description,
    artist: nftConfig.artist,
    image: imageUri,
    attributes: [
      { trait_type: "Artist", value: nftConfig.artist },
      { trait_type: "Number", value: "42" },
    ],
    properties: {
      category: "image",
      files: [{ uri: imageUri, type: "image/png" }],
    },
  };
}
