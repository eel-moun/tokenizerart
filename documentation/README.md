# 42 Constellation: documentation

## What it is

A non-fungible token (NFT) on Solana: one indivisible token attached to one picture, the number 42 drawn as a constellation. It lives on devnet, Solana's public test network, and has no monetary value. Owning it means being the wallet the blockchain names as its holder.

| Property | Value |
|---|---|
| Name | 42 Constellation |
| Symbol | 42ART |
| Artist | eel-moun |
| Standard | SPL token, Token-2022 program, metadata stored on the token |
| Supply / decimals | 1, fixed / 0 |
| Image | PNG 1200 × 1200 on IPFS |

## How it works

```
NFT account on Solana ──(uri)──▶ metadata.json on IPFS ──(image)──▶ 42-constellation.png on IPFS
  name: 42 Constellation           name, artist, description
```

The image and [`mint/metadata.json`](../mint/metadata.json) were pinned on IPFS through [Pinata](https://pinata.cloud). An IPFS link contains a fingerprint of the file it points to, so neither file can be swapped.

On Solana an NFT is not a contract: it is a *mint* account managed by Solana's standard, audited Token-2022 program. No custom program is written. The code in [`code/`](../code) builds the standard instructions, one file per part:

| File | What it does |
|---|---|
| [`config.ts`](../code/config.ts) | The NFT's name, symbol and metadata link, and the network (devnet) |
| [`create-nft.ts`](../code/create-nft.ts) `createNft` | Creates the NFT account with 0 decimals, writes the name, symbol and link on it, then revokes the right to edit them |
| [`mint-nft.ts`](../code/mint-nft.ts) `mintNft` | Issues the single unit to the deployer's wallet, then revokes the right to mint, so the supply stays at 1 |
| [`owner-of.ts`](../code/owner-of.ts) `ownerOf` | Returns the wallet that holds the NFT, like ERC-721's `ownerOf` |
| [`utils.ts`](../code/utils.ts) | Loads the wallet, reads the NFT address argument, prints errors readably |

## Who can do what

| Action | Who |
|---|---|
| Mint the NFT | The deployer, once |
| Mint a second copy | Nobody: mint authority revoked |
| Change the name or metadata link | Nobody: metadata authority revoked at deployment |
| Freeze the NFT | Nobody: no freeze authority is ever set |
| Transfer the NFT | Its current owner only (the token program checks the signature) |
| Read the owner and metadata | Anyone |

The wallet key is read from `~/.config/solana/id.json`, outside the repository. No key or password is stored in the repository.

## Deploy and mint

Requirements: Node.js 20+, the [Solana CLI](https://solana.com/docs/intro/installation).

```sh
npm install
solana-keygen new                     # creates the wallet in ~/.config/solana/id.json
solana address                        # fund this address with test SOL at https://faucet.solana.com

npm run deploy                        # creates the NFT and prints its address
npm run mint -- <NFT address>         # mints it to your wallet
npm run owner-of -- <NFT address>     # shows its name, metadata link and owner
```

## Using the NFT

- **See it:** open `https://explorer.solana.com/address/<NFT address>?cluster=devnet` for the on-chain data, and the metadata link for the artist, the description and the image.
- **Check the owner:** `npm run owner-of -- <NFT address>`.
- **Give it away:** only the owner can, for example with `spl-token transfer --fund-recipient <NFT address> 1 <wallet>`.
