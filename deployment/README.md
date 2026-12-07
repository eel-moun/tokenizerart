# Deployment runbook

Everything needed to mint the NFT on Solana **devnet**. No real money is involved.

| File | Purpose |
|---|---|
| `.env.example` | The environment variables the scripts read |
| `deployed.json` | Written by the mint: network, NFT address, transaction |
| [`../mint/`](../mint) | The artwork, the metadata file and the IPFS record |

## Prerequisites

- Node.js 20 or newer
- The Solana CLI (`solana`, `solana-keygen`, `solana-test-validator`)
- A free [Pinata](https://pinata.cloud) account, to keep the files available on IPFS

## 1. Install dependencies

```sh
cd code
npm install
```

## 2. Create the owner keypair and fund it with test SOL

```sh
solana-keygen new                # writes ~/.config/solana/id.json
solana config set --url devnet
solana address                   # prints the wallet address to fund
```

Paste the wallet address into the web faucet at https://faucet.solana.com. Minting costs well under 0.1 SOL.

The keypair stays outside the repository. Never commit it.

## 3. Test on a local validator first

```sh
solana-test-validator --reset    # terminal 1
cd code && npm test              # terminal 2
```

## 4. Draw the artwork

```sh
npm run generate-art
```

This writes `mint/42-constellation.svg` and `mint/42-constellation.png`. The files are already in the repository; running the command again produces the same picture.

## 5. Store the image and the metadata on IPFS

In Pinata, create an API key with the right to upload files and copy its JWT. Keep it out of the repository.

```sh
export PINATA_JWT=<the JWT>
npm run upload
```

The script pins the image, builds `mint/metadata.json` with the image link, pins that file too, and records both identifiers in `mint/ipfs.json`.

Open the two links it prints in a browser before going further. **The metadata link is written on-chain at the next step and is final.**

## 6. Mint

```sh
npm run mint-nft                       # mints to the owner's wallet
npm run mint-nft -- <wallet address>   # or to another wallet
```

One transaction creates the NFT with its metadata, mints the single unit and revokes every authority. The NFT address is saved in `deployment/deployed.json`.

## 7. Verify

```sh
npm run verify
npm run owner-of
```

Then open the NFT address on an explorer, with the cluster set to devnet:

- `https://explorer.solana.com/address/<NFT address>?cluster=devnet`
- `https://solscan.io/token/<NFT address>?cluster=devnet`

## 8. Record the result

Copy the NFT address, the network and the IPFS links into the root `README.md`, and commit `deployed.json`, `mint/ipfs.json` and `mint/metadata.json`.
