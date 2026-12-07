/**
 * Tests of the metadata rules. They need no network and no validator.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { NFT_CONFIG } from "../src/config.js";
import { buildArtworkSvg } from "../src/generate-art.js";
import { assertValidNftConfig, buildOffChainMetadata } from "../src/metadata.js";
import { isIpfsUri, verifyOffChainMetadata } from "../src/verify.js";

const IMAGE_URI =
  "https://gateway.pinata.cloud/ipfs/bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy";

test("the project's own configuration respects the subject's rules", () => {
  assert.doesNotThrow(() => assertValidNftConfig(NFT_CONFIG));
});

test("a name without 42 is rejected", () => {
  assert.throws(
    () => assertValidNftConfig({ ...NFT_CONFIG, name: "Constellation" }),
    /42/,
  );
});

test("a name that is only 42, without a title, is rejected", () => {
  assert.throws(
    () => assertValidNftConfig({ ...NFT_CONFIG, name: "42" }),
    /title/,
  );
});

test("an empty artist name is rejected", () => {
  assert.throws(
    () => assertValidNftConfig({ ...NFT_CONFIG, artist: " " }),
    /artist/,
  );
});

test("the off-chain metadata carries the name, the artist and the image", () => {
  const metadata = buildOffChainMetadata(NFT_CONFIG, IMAGE_URI);
  assert.equal(metadata.name, NFT_CONFIG.name);
  assert.equal(metadata.artist, NFT_CONFIG.artist);
  assert.equal(metadata.image, IMAGE_URI);
  assert.deepEqual(
    verifyOffChainMetadata(metadata, NFT_CONFIG).filter((check) => !check.passed),
    [],
  );
});

test("a metadata file naming another artist fails verification", () => {
  const forged = { ...buildOffChainMetadata(NFT_CONFIG, IMAGE_URI), artist: "someone-else" };
  const failed = verifyOffChainMetadata(forged, NFT_CONFIG).filter(
    (check) => !check.passed,
  );
  assert.equal(failed.length, 1);
});

test("only IPFS links are accepted as IPFS", () => {
  assert.equal(isIpfsUri(IMAGE_URI), true);
  assert.equal(isIpfsUri(IMAGE_URI.replace("https://gateway.pinata.cloud/ipfs/", "ipfs://")), true);
  assert.equal(isIpfsUri("https://example.com/image.png"), false);
  assert.equal(isIpfsUri(""), false);
});

test("the artwork is drawn identically on every run", () => {
  assert.equal(buildArtworkSvg(), buildArtworkSvg());
});
