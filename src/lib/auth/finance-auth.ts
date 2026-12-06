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

export interface FinanceAuthContext {
  user: SafeUser;
  committee: ICommittee;
  membership?: ICommitteeMembership;
  isManager: boolean;
}

/**
 * Validates that the acting user is authorized to manage and review finances for the committee.
 * Allowed roles: COMMITTEE_ADMIN or FINANCE_MANAGER (or global SUPER_ADMIN).
 * Throws 401 if unauthenticated, 404 if workspace not found, 403 if unauthorized.
 */
export async function requireFinanceManager(
  committeeSlugOrId: string
): Promise<FinanceAuthContext> {
  const user = await requireVerifiedUser();

  const committee = await resolveCommittee(committeeSlugOrId);
  if (!committee) {
    throw new AuthError("Committee workspace not found", 404);
  }

  // Global SUPER_ADMIN has full administrative oversight
  if (user.globalRole === "SUPER_ADMIN") {
    return {
      user,
      committee,
      isManager: true,
    };
  }

  await connectToDatabase();
  const membership = await CommitteeMembership.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "ACTIVE",
  });

  const allowedRoles = ["COMMITTEE_ADMIN", "FINANCE_MANAGER"];
  if (!membership || !allowedRoles.includes(membership.role)) {
    throw new AuthError(
      "Access denied: Only finance managers or committee administrators can access financial records",
      403
    );
  }

  return {
    user,
    committee,
    membership,
    isManager: true,
  };
}

/**
 * Resolves context for financial self-service (e.g. donors checking receipts).
 */
export async function getFinanceContext(
  committeeSlugOrId: string
): Promise<{
  user: SafeUser | null;
  committee: ICommittee | null;
  membership: ICommitteeMembership | null;
  isManager: boolean;
  isMember: boolean;
}> {
  const committee = await resolveCommittee(committeeSlugOrId);
  if (!committee) {
    return {
      user: null,
      committee: null,
      membership: null,
      isManager: false,
      isMember: false,
    };
  }

  const user = await getCurrentUser();
  if (!user || user.accountStatus !== "ACTIVE") {
    return {
      user,
      committee,
      membership: null,
      isManager: false,
      isMember: false,
    };
  }

  if (user.globalRole === "SUPER_ADMIN") {
    return {
      user,
      committee,
      membership: null,
      isManager: true,
      isMember: true,
    };
  }

  await connectToDatabase();
  const membership = await CommitteeMembership.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "ACTIVE",
  });

  const isManager = !!membership && ["COMMITTEE_ADMIN", "FINANCE_MANAGER"].includes(membership.role);
  const isMember = !!membership;

  return {
    user,
    committee,
    membership,
    isManager,
    isMember,
  };
}
