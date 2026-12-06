import { connectToDatabase } from "@/lib/db";
import type { ICommittee } from "@/models/Committee";
import { CommitteeMembership, type ICommitteeMembership } from "@/models/CommitteeMembership";
import {
  requireVerifiedUser,
  getCurrentUser,
  AuthError,
} from "@/lib/auth/authorization";
import { resolveCommittee } from "@/lib/auth/committee-auth";
import type { SafeUser } from "@/types";

export interface EventAuthContext {
  user: SafeUser;
  committee: ICommittee;
  membership?: ICommitteeMembership;
  isAdmin: boolean;
}

/**
 * Validates that the acting user is authorized to manage events for the given committee.
 * Only COMMITTEE_ADMIN (or SUPER_ADMIN) is allowed.
 * Throws 401 if unauthenticated, 404 if workspace not found, 403 if unauthorized.
 */
export async function requireEventAdmin(
  committeeSlugOrId: string
): Promise<EventAuthContext> {
  const user = await requireVerifiedUser();

  const committee = await resolveCommittee(committeeSlugOrId);
  if (!committee) {
    throw new AuthError("Committee workspace not found", 404);
  }

  // Check SUPER_ADMIN global role
  if (user.globalRole === "SUPER_ADMIN") {
    return {
      user,
      committee,
      isAdmin: true,
    };
  }

  await connectToDatabase();
  const membership = await CommitteeMembership.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "ACTIVE",
  });

  if (!membership || membership.role !== "COMMITTEE_ADMIN") {
    throw new AuthError(
      "Access denied: Only committee administrators can manage events",
      403
    );
  }

  return {
    user,
    committee,
    membership,
    isAdmin: true,
  };
}

/**
 * Resolves viewing permissions for a committee workspace.
 * Returns whether the viewer is an active committee member/admin.
 */
export async function getEventViewContext(
  committeeSlugOrId: string
): Promise<{
  user: SafeUser | null;
  committee: ICommittee | null;
  isMember: boolean;
  isAdmin: boolean;
}> {
  const committee = await resolveCommittee(committeeSlugOrId);
  if (!committee) {
    return { user: null, committee: null, isMember: false, isAdmin: false };
  }

  const user = await getCurrentUser();
  if (!user || user.accountStatus !== "ACTIVE") {
    return { user, committee, isMember: false, isAdmin: false };
  }

  if (user.globalRole === "SUPER_ADMIN") {
    return { user, committee, isMember: true, isAdmin: true };
  }

  await connectToDatabase();
  const membership = await CommitteeMembership.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "ACTIVE",
  });

  if (!membership) {
    return { user, committee, isMember: false, isAdmin: false };
  }

  return {
    user,
    committee,
    isMember: true,
    isAdmin: membership.role === "COMMITTEE_ADMIN",
  };
}
