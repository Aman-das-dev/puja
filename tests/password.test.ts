import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "../src/lib/auth/password.ts";

describe("Password Security & Hashing", () => {
  const plainPassword = "SuperSecurePassword123!";

  it("hashes passwords into non-plaintext bcrypt strings", async () => {
    const hash = await hashPassword(plainPassword);
    assert.ok(hash);
    assert.notEqual(hash, plainPassword);
    assert.ok(hash.startsWith("$2a$") || hash.startsWith("$2b$"));
  });

  it("verifies correct passwords against hash", async () => {
    const hash = await hashPassword(plainPassword);
    const isValid = await verifyPassword(plainPassword, hash);
    assert.equal(isValid, true);
  });

  it("rejects incorrect passwords", async () => {
    const hash = await hashPassword(plainPassword);
    const isValid = await verifyPassword("WrongPassword123!", hash);
    assert.equal(isValid, false);
  });

  it("rejects empty candidate or empty hash", async () => {
    const isValid1 = await verifyPassword("", "some-hash");
    assert.equal(isValid1, false);

    const isValid2 = await verifyPassword("password", "");
    assert.equal(isValid2, false);
  });
});
