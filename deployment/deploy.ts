/**
 * Deploys the NFT on Solana devnet, with its on-chain metadata.
 * Usage: npm run deploy
 */

import { createNft } from "../code/create-nft.js";
import { loadWallet, run } from "../code/utils.js";

run(async () => {
  const { nft, signature } = await createNft(loadWallet());
  console.log(`Deployed: ${nft.toBase58()}\nTransaction: ${signature}`);
  console.log(`Next: npm run mint -- ${nft.toBase58()}`);
});
