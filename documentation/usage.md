# Using the NFT

All commands run from the `code` folder. Minting itself is covered in [`deployment/README.md`](../deployment/README.md).

## Setup

```sh
cd code
npm install
export SOLANA_CLUSTER=devnet     # or localnet
```

The scripts find the NFT through `deployment/deployed.json`. To target another NFT, set `MINT_ADDRESS`.

## Commands

| Command | What it does | Needs a key |
|---|---|---|
| `npm run generate-art` | Draws the artwork into `mint/` | No |
| `npm run upload` | Stores the image and the metadata on IPFS | Pinata token |
| `npm run mint-nft -- [wallet]` | Mints the NFT (to the owner by default) and revokes all authorities | Owner keypair |
| `npm run owner-of -- [NFT address]` | Prints the wallet that owns the NFT | No |
| `npm run verify` | Checks every property on-chain and in the metadata file, prints the image link | No |
| `npm run transfer -- <wallet>` | Gives the NFT to another wallet | Current owner's keypair |
| `npm test` | Runs the test suite against a local validator | No |

## A minimal demonstration

```sh
npm run verify                              # every check prints PASS, then the image link
npm run owner-of                            # the owner's wallet

solana-keygen new --no-bip39-passphrase -o /tmp/friend.json   # a second wallet
npm run transfer -- "$(solana-keygen pubkey /tmp/friend.json)"
npm run owner-of                            # now the friend's wallet

npm run transfer -- "$(solana address)"     # refused: the first wallet no longer owns it
```

To send it back, the friend's wallet must sign and pay the fee, so it needs a little test SOL from the faucet:

```sh
OWNER_KEYPAIR_PATH=/tmp/friend.json npm run transfer -- "$(solana address)"
```

## Displaying the NFT

- **The image:** open the image link printed by `npm run verify` (also in `mint/ipfs.json`). The same picture is in `mint/42-constellation.png`.
- **The on-chain record:** open `https://explorer.solana.com/address/<NFT address>?cluster=devnet`. It shows the supply of 1, the absent authorities and the metadata fields (name, symbol, URI, artist).
- **In a wallet app:** switch the wallet to devnet. Whether a given wallet shows the picture depends on its support for Token-2022 metadata.

## Confirming the owner

`npm run owner-of` is the equivalent of ERC-721's `ownerOf(tokenId)`. A Solana NFT does not store its owner in the mint account: its single unit sits in a token account that names the wallet it belongs to. The script locates that token account through the NFT's transaction history, reads it, and prints the wallet. The same information is on the explorer, under the NFT's holders.

The script does not ask the RPC server to search token accounts by mint (`getTokenLargestAccounts`, `getProgramAccounts`): the public devnet server refuses both.

## Vocabulary for readers coming from Ethereum

| Ethereum / BNB Chain | Solana equivalent here |
|---|---|
| ERC-721 / BEP-721 standard | SPL token with supply 1 and 0 decimals |
| Contract address + token ID | Mint address (one per NFT) |
| `ownerOf(tokenId)` | Owner of the token account holding the unit (`npm run owner-of`) |
| `tokenURI(tokenId)` | `uri` field of the on-chain metadata |
| `transferFrom` | Token transfer of 1 unit (`npm run transfer`) |
| `onlyOwner` minting | Mint authority |
| Renouncing ownership | Setting the authorities to none |
| Testnet | Devnet |
| Etherscan / BscScan | Solana Explorer / Solscan |
