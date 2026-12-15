# TokenizeArt: 42 Constellation

A one-of-one NFT on Solana, built for the 42 TokenizeArt project.

![42 Constellation](mint/42-constellation.png)

## Minted NFT

| | |
|---|---|
| Network | Solana devnet |
| Name / artist | 42 Constellation / eel-moun |
| NFT address | `FymeVCs2Twqi6mkQXxkj8hMuM3tzPiqfaxSqSDrNKWfc` |
| Owner | `AaPWTLRtiDp7r2MjTd4zTVnknK4jHQmYk1embJ3cHeJ6` |
| Image on IPFS | [`bafybeifhmpv…sgzd4`](https://gateway.pinata.cloud/ipfs/bafybeifhmpv57whahbu7677vmhgbhwaqzcv7k5q2m7iiyjbaezwj3sgzd4) |
| Metadata on IPFS | [`bafkreidklsx…oidc6u`](https://gateway.pinata.cloud/ipfs/bafkreidklsxlopwxw3zukj4anctemrdwj63xv7siw4stgv6voboboidc6u) |
| Explorer | [Solana Explorer](https://explorer.solana.com/address/FymeVCs2Twqi6mkQXxkj8hMuM3tzPiqfaxSqSDrNKWfc?cluster=devnet) |

## Repository

| Folder | Content |
|---|---|
| [`code/`](code) | The NFT's definition (`config.ts`) and its logic, one file per part: `create-nft.ts`, `mint-nft.ts`, `owner-of.ts`, `utils.ts` |
| [`deployment/`](deployment) | `deploy.ts`: creates the NFT on devnet |
| [`mint/`](mint) | `mint.ts`, `owner-of.ts`, the image and its metadata file (both on IPFS) |
| [`documentation/`](documentation) | How it works, who can do what, how to deploy, mint and use it |

## Choices

- **Blockchain: Solana.** The subject leaves the platform open. Solana has a free test network (devnet) with a faucet and explorers, and its token standard is implemented once by a shared, audited program instead of a new contract per project, which removes a whole class of bugs.
- **Standard: SPL Token-2022.** An NFT on Solana is a token with 0 decimals, a supply of 1 and no mint authority ([SPL Token docs](https://www.solana-program.com/docs/token)). Token-2022's metadata extension stores the name, the symbol and the IPFS link directly on the token ([docs](https://www.solana-program.com/docs/token-2022/extensions)). Metaplex, the usual alternative, adds a third-party program.
- **No custom smart contract.** The NFT is managed by the standard token program. A custom program would add risk without adding anything this NFT needs.
- **Language: TypeScript**, with Solana's official libraries (`@solana/web3.js`, `@solana/spl-token`), run with `tsx`.
- **Storage: IPFS through Pinata.** An IPFS link is a fingerprint of the file, so the image behind the NFT can never be swapped.

## Quick start

```sh
npm install
npm run owner-of -- FymeVCs2Twqi6mkQXxkj8hMuM3tzPiqfaxSqSDrNKWfc   # name, metadata link and owner
```

Deploying and minting: see the [documentation](documentation/README.md).
