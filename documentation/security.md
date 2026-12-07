# Security model

## Who can do what

| Action | Who can do it | Why |
|---|---|---|
| Mint the NFT | The holder of the owner keypair, once | The mint transaction must be signed by it |
| Mint a second copy | Nobody | Mint authority is revoked in the mint transaction |
| Change the name, artist or metadata link | Nobody | Metadata update authority is revoked in the mint transaction |
| Point the NFT to other metadata | Nobody | The metadata pointer is created without an authority |
| Freeze the NFT in a wallet | Nobody | No freeze authority is ever set |
| Transfer the NFT | Its current owner only | The token program checks the owner's signature |
| Read the owner and the metadata | Anyone | Public chain data |

All the revocations happen in the same transaction as the mint. Solana applies a transaction entirely or not at all, so the NFT never exists in a state where a copy could be minted.

## No custom program

No smart contract was written or deployed. The NFT is handled by Solana's Token-2022 program, which is public and has been audited. Consequences:

- No custom logic that could contain a bug or a backdoor.
- No program upgrade authority to protect.
- The code under review is the off-chain scripts in `code/`, which only build standard instructions.

## Key management

- The owner keypair is stored outside the repository (`~/.config/solana/id.json` by default) and `.gitignore` blocks keypair files.
- The Pinata token is read from the environment, never written to disk or printed.
- The mint's own keypair is generated in memory, used once to sign the creation, and discarded. It grants no power afterwards.
- After the mint, the owner key controls only the NFT it holds, like any other holder's key.

## Integrity of the image and metadata

The on-chain link points to the metadata file by its IPFS content identifier, and the metadata file points to the image the same way. An identifier is derived from the file's bytes, so neither file can be replaced without changing a link, and the first link cannot be changed.

## Safeguards in the scripts

- **Test networks only.** The scripts accept `devnet` and `localnet` and refuse anything else, so real funds cannot be spent by mistake.
- **No accidental second mint.** `mint-nft` stops if `deployment/deployed.json` already exists.
- **Metadata rules enforced.** Upload and mint both fail if the name lacks `42` or a title, or if the artist is empty.
- **Checked transfers.** Transfers state the mint and decimals, and the program rejects a mismatch.

## How to verify the claims

- `npm run verify` reads the chain and checks each line of the table above, plus the name, the artist and the IPFS links.
- `npm test` mints an NFT on a local validator, then attempts to mint a copy, freeze it, edit its metadata and transfer it from a wallet that does not own it. Each attempt must be refused.
- An explorer shows the supply and the authorities directly on the NFT's page.

## Known limits

- **Authenticity rests on the address.** Anyone can mint their own token named "42 Constellation" with `artist: eel-moun`: the artist field is text, not a signature. The genuine NFT is the one whose address is published in this repository, minted by the wallet recorded in `deployed.json`.
- **Single owner key.** There is no multisig. If the key of the wallet holding the NFT leaks, the NFT can be transferred away. Its properties cannot be affected.
- **Availability on IPFS.** IPFS guarantees that a file cannot be altered, not that it stays online. The files remain available while at least one node pins them (here, the Pinata account). The picture can always be re-pinned from `mint/`: the same bytes give the same identifier.
- **Gateway in the link.** The on-chain link uses a public HTTP gateway (`gateway.pinata.cloud` by default) so that browsers and explorers can open it. If that gateway is down, the same identifier can be opened through any other gateway.
- **Marketplace and wallet support.** The NFT uses Token-2022 metadata, not Metaplex. Applications that only read Metaplex metadata will show it as a token without a picture.
- **Devnet.** Devnet is a test network that its operators can reset; it gives no permanence guarantee.
