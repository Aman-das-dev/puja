import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateRandomToken, hashToken } from "../src/lib/auth/tokens.ts";

describe("Cryptographic Token Management", () => {
  it("generates opaque cryptographically random tokens with 64 hex characters", () => {
    const token1 = generateRandomToken(32);
    const token2 = generateRandomToken(32);

    assert.equal(typeof token1, "string");
    assert.equal(token1.length, 64);
    assert.notEqual(token1, token2);
  });

  it("produces deterministic SHA-256 hashes", () => {
    const raw = "sample-raw-token-value-1234567890";
    const hash1 = hashToken(raw);
    const hash2 = hashToken(raw);

    assert.equal(hash1, hash2);
    assert.equal(hash1.length, 64);
    assert.notEqual(hash1, raw);
  });

  it("produces completely different hashes for different tokens", () => {
    const hash1 = hashToken("token-a");
    const hash2 = hashToken("token-b");
    assert.notEqual(hash1, hash2);
  });
});
