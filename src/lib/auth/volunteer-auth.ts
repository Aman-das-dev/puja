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

export interface VolunteerAuthContext {
  user: SafeUser;
  committee: ICommittee;
  membership?: ICommitteeMembership;
  isCoordinator: boolean;
}

/**
 * Validates that the acting user is authorized to manage volunteers and shifts for the committee.
 * Allowed roles: COMMITTEE_ADMIN or VOLUNTEER_COORDINATOR (or global SUPER_ADMIN).
 * Throws 401 if unauthenticated, 404 if workspace not found, 403 if unauthorized.
 */
export async function requireVolunteerCoordinator(
  committeeSlugOrId: string
): Promise<VolunteerAuthContext> {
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
      isCoordinator: true,
    };
  }

  await connectToDatabase();
  const membership = await CommitteeMembership.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "ACTIVE",
  });

  const allowedRoles = ["COMMITTEE_ADMIN", "VOLUNTEER_COORDINATOR"];
  if (!membership || !allowedRoles.includes(membership.role)) {
    throw new AuthError(
      "Access denied: Only volunteer coordinators or committee administrators can manage volunteers",
      403
    );
  }

  return {
    user,
    committee,
    membership,
    isCoordinator: true,
  };
}

/**
 * Resolves context for volunteer viewing and self-service.
 */
export async function getVolunteerContext(
  committeeSlugOrId: string
): Promise<{
  user: SafeUser | null;
  committee: ICommittee | null;
  membership: ICommitteeMembership | null;
  isCoordinator: boolean;
  isMember: boolean;
}> {
  const committee = await resolveCommittee(committeeSlugOrId);
  if (!committee) {
    return {
      user: null,
      committee: null,
      membership: null,
      isCoordinator: false,
      isMember: false,
    };
  }

  const user = await getCurrentUser();
  if (!user || user.accountStatus !== "ACTIVE") {
    return {
      user,
      committee,
      membership: null,
      isCoordinator: false,
      isMember: false,
    };
  }

  if (user.globalRole === "SUPER_ADMIN") {
    return {
      user,
      committee,
      membership: null,
      isCoordinator: true,
      isMember: true,
    };
  }

  await connectToDatabase();
  const membership = await CommitteeMembership.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "ACTIVE",
  });

  const isCoordinator =
    Boolean(membership) &&
    (membership?.role === "COMMITTEE_ADMIN" ||
      membership?.role === "VOLUNTEER_COORDINATOR");

  return {
    user,
    committee,
    membership,
    isCoordinator,
    isMember: Boolean(membership),
  };
}
