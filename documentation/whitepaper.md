# 42 Constellation whitepaper

## What it is

42 Constellation is a non-fungible token (NFT) on the Solana blockchain: a single, indivisible token attached to one picture, the number 42 drawn as a constellation in a night sky. It is a demonstration piece: it shows what a correct and secure NFT looks like, and claims nothing more. It has no monetary value and lives on devnet, Solana's public test network.

## What it represents

Owning the token means being the wallet the blockchain designates as the holder of this one artwork. It is a public, verifiable record of who holds the piece. It grants no copyright, no access and no financial right.

## Properties

| Property | Value |
|---|---|
| Name | 42 Constellation |
| Symbol | 42ART |
| Artist | eel-moun |
| Standard | SPL token (Token-2022 program) with on-chain metadata |
| Supply | 1, fixed |
| Decimals | 0 |
| Image | PNG, 1200 × 1200, stored on IPFS |
| Network | Solana devnet |

## How it is made

1. **The artwork** is drawn by a program. The same code always produces the same picture.
2. **The image is stored on IPFS**, a distributed file network where a file's address is a fingerprint of its content.
3. **A metadata file** (name, artist, description, image address) is stored on IPFS too.
4. **The NFT is minted**: one transaction creates the token, writes its name, its artist and the metadata address on-chain, issues the single unit to its first owner, and destroys every privilege over it.

## What a holder can rely on

- **It is unique.** The supply is 1 and the ability to mint is destroyed.
- **It cannot change.** The on-chain name, artist and metadata address are final, and the addresses identify the files by their content.
- **It cannot be frozen or taken back.** There is no freeze authority and no special role for the minter.
- **No hidden logic.** There is no custom program. The NFT is managed only by Solana's standard token program, which is public and audited.

Each of these can be checked by anyone on a blockchain explorer or with `npm run verify`.

## What it can do

- Be held in a Solana wallet.
- Be given to another wallet by its owner, and by nobody else.
- Be inspected publicly: its owner, its metadata and every transfer are visible on-chain.

## What it deliberately does not do

- No collection, royalties, marketplace listing or burning mechanics.
- No minting website, and the image itself is on IPFS rather than on-chain (the project's bonus parts were not attempted, apart from the care put in the artwork).
- No value: it must not be sold or presented as an investment.
