/**
 * Mints the NFT to the deployer's wallet. Deployer only, once.
 * Usage: npm run mint -- <NFT address>
 */

import { mintNft } from "../code/mint-nft.js";
import { loadWallet, nftArgument, run } from "../code/utils.js";

run(async () => {
  const nft = nftArgument();
  const signature = await mintNft(loadWallet(), nft);
  console.log(`Minted: ${nft.toBase58()}\nTransaction: ${signature}`);
});
