import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { requireRole, AuthError } from "./authorization";
import { Committee, type ICommittee } from "@/models/Committee";
import type { SafeUser } from "@/types";

/**
 * Enforces that the current authenticated user has the SUPER_ADMIN global role.
 * Throws 401 if unauthenticated, 403 if user lacks SUPER_ADMIN or is suspended.
 */
export async function requireSuperAdmin(): Promise<SafeUser> {
  return requireRole(["SUPER_ADMIN"]);
}

/**
 * Resolves a committee by ID or slug without status filtering,
 * allowing platform administrators to view and manage suspended committees.
 */
export async function resolveAnyCommittee(
  slugOrId: string
): Promise<ICommittee | null> {
  await connectToDatabase();

  if (mongoose.Types.ObjectId.isValid(slugOrId) && slugOrId.length === 24) {
    const byId = await Committee.findById(slugOrId);
    if (byId) return byId;
  }

  return Committee.findOne({
    slug: slugOrId.toLowerCase().trim(),
  });
}

/**
 * Safeguard against administrator self-lockout.
 */
export function assertNotSelfLockout(
  actingUserId: string,
  targetUserId: string,
  newAccountStatus?: string
): void {
  if (actingUserId === targetUserId && newAccountStatus === "SUSPENDED") {
    throw new AuthError(
      "Administrators cannot suspend their own active account",
      400
    );
  }
}
