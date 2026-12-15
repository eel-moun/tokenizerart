/**
 * Shows the NFT's on-chain metadata and its current owner. Read-only, no key needed.
 * Usage: npm run owner-of -- <NFT address>
 */

import { getTokenMetadata } from "@solana/spl-token";
import { connection } from "../code/config.js";
import { ownerOf } from "../code/owner-of.js";
import { nftArgument, run } from "../code/utils.js";

run(async () => {
  const nft = nftArgument();
  const metadata = await getTokenMetadata(connection, nft);
  if (!metadata) throw new Error(`${nft.toBase58()} has no NFT metadata.`);

  console.log(`NFT:      ${nft.toBase58()}
Name:     ${metadata.name}
Metadata: ${metadata.uri}
Owner:    ${(await ownerOf(nft)).toBase58()}`);
});
