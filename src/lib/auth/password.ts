import bcrypt from "bcryptjs";

const BCRYPT_SALT_ROUNDS = 12;

/**
 * Hashes a plaintext password using bcrypt with cost factor 12.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

/**
 * Compares a candidate password with a stored bcrypt hash.
 */
export async function verifyPassword(
  candidate: string,
  hash: string
): Promise<boolean> {
  if (!candidate || !hash) {
    return false;
  }
  return bcrypt.compare(candidate, hash);
}
