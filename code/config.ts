/** The NFT's definition and the network it lives on. */

import { Connection, clusterApiUrl } from "@solana/web3.js";

/** Written on-chain at deployment. Final afterwards. */
export const NFT = {
  name: "42 Constellation", // the subject requires "42" and a title
  symbol: "42ART",
  // mint/metadata.json, pinned on IPFS. It holds the artist (eel-moun), the
  // description and the link to the image, also on IPFS.
  uri: "https://gateway.pinata.cloud/ipfs/bafkreidklsxlopwxw3zukj4anctemrdwj63xv7siw4stgv6voboboidc6u",
};

/** Solana devnet: a test network, no real money. */
export const connection = new Connection(clusterApiUrl("devnet"), "confirmed");
