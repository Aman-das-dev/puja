import crypto from "node:crypto";

/**
 * Generates an opaque, cryptographically secure random token (64 hex characters for 32 bytes).
 */
export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

/**
 * Computes the SHA-256 hash of a raw token for safe database persistence.
 * Raw tokens are never stored in the database.
 */
export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}
