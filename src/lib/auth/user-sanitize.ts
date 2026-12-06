import type { IUser } from "@/models/User";
import type { SafeUser } from "@/types";

/**
 * Maps a Mongoose User document to a sanitized SafeUser object.
 * Strictly excludes passwordHash, raw tokens, and internal security metadata.
 */
export function toSafeUser(user: IUser): SafeUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone || undefined,
    globalRole: user.globalRole,
    registrationCategory: user.registrationCategory,
    accountStatus: user.accountStatus,
    emailVerifiedAt: user.emailVerifiedAt
      ? user.emailVerifiedAt.toISOString()
      : null,
    createdAt: user.createdAt
      ? user.createdAt.toISOString()
      : new Date().toISOString(),
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
  };
}
