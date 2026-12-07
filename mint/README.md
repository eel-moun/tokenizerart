# Mint files

What the NFT is made of.

| File | Purpose | Written by |
|---|---|---|
| `42-constellation.svg` | The artwork as vector shapes | `npm run generate-art` |
| `42-constellation.png` | The artwork as an image (1200 × 1200). This is the file stored on IPFS | `npm run generate-art` |
| `metadata.json` | The description wallets and explorers download: name, artist, description, image link. Stored on IPFS | `npm run upload` |
| `ipfs.json` | The IPFS identifiers (CIDs) and links of the image and the metadata | `npm run upload` |

`metadata.json` and `ipfs.json` appear once the upload step of the [deployment runbook](../deployment/README.md) has been run.

## How the pieces link together

```
NFT account on Solana ──(uri)──▶ metadata.json on IPFS ──(image)──▶ 42-constellation.png on IPFS
  name:   42 Constellation         name, artist, description
  artist: eel-moun
```

Each arrow is an IPFS link, which contains a fingerprint of the file it points to. Changing either file would change its fingerprint and break the link, and the first link is written on-chain where it cannot be edited.
