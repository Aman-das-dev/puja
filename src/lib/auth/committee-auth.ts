import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Committee, type ICommittee } from "@/models/Committee";
import { CommitteeMembership, type ICommitteeMembership } from "@/models/CommitteeMembership";
import { requireVerifiedUser, AuthError } from "./authorization";
import { toUserWorkspace } from "@/lib/workspace/workspace-sanitize";
import type { SafeUser, CommitteeRole, UserWorkspace } from "@/types";

export interface CommitteeAuthContext {
  user: SafeUser;
  committee: ICommittee;
  membership: ICommitteeMembership;
}

/**
 * Resolves a committee by either its ObjectId or its URL-safe slug.
 */
export async function resolveCommittee(
  slugOrId: string
): Promise<ICommittee | null> {
  await connectToDatabase();

  if (mongoose.Types.ObjectId.isValid(slugOrId) && slugOrId.length === 24) {
    const byId = await Committee.findOne({
      _id: slugOrId,
      status: "ACTIVE",
    });
    if (byId) return byId;
  }

  return Committee.findOne({
    slug: slugOrId.toLowerCase().trim(),
    status: "ACTIVE",
  });
}

/**
 * Returns a user's active membership in a specific committee, or null if none exists.
 */
export async function getUserCommitteeMembership(
  userId: string,
  committeeId: string | mongoose.Types.ObjectId
): Promise<ICommitteeMembership | null> {
  await connectToDatabase();
  return CommitteeMembership.findOne({
    userId,
    committeeId,
    status: "ACTIVE",
  });
}

/**
 * Enforces that the current authenticated user has an active membership in the specified committee.
 * Throws 404 if the committee is not found, or 403 if the user is not an active member.
 */
export async function requireCommitteeMembership(
  slugOrId: string
): Promise<CommitteeAuthContext> {
  const user = await requireVerifiedUser();

  const committee = await resolveCommittee(slugOrId);
  if (!committee) {
    throw new AuthError("Committee workspace not found", 404);
  }

  const membership = await getUserCommitteeMembership(user.id, committee._id);
  if (!membership) {
    throw new AuthError(
      "Access denied: You are not an active member of this committee workspace",
      403
    );
  }

  return { user, committee, membership };
}

/**
 * Enforces that the user has one of the specified roles within the committee.
 * Throws 403 if the user's committee role is not permitted.
 */
export async function requireCommitteeRole(
  slugOrId: string,
  allowedRoles: CommitteeRole[]
): Promise<CommitteeAuthContext> {
  const context = await requireCommitteeMembership(slugOrId);

  if (!allowedRoles.includes(context.membership.role)) {
    throw new AuthError(
      "Access denied: You do not possess the required permissions in this committee",
      403
    );
  }

  return context;
}

/**
 * Enforces that the user has the COMMITTEE_ADMIN role in the specified committee.
 */
export async function requireCommitteeAdmin(
  slugOrId: string
): Promise<CommitteeAuthContext> {
  return requireCommitteeRole(slugOrId, ["COMMITTEE_ADMIN"]);
}

/**
 * Returns all active workspaces where the given user has an active membership.
 */
export async function listUserWorkspaces(
  userId: string
): Promise<UserWorkspace[]> {
  await connectToDatabase();

  const memberships = await CommitteeMembership.find({
    userId,
    status: "ACTIVE",
  }).sort({ joinedAt: -1 });

  if (!memberships.length) {
    return [];
  }

  const committeeIds = memberships.map((m) => m.committeeId);
  const committees = await Committee.find({
    _id: { $in: committeeIds },
    status: "ACTIVE",
  });

  const committeeMap = new Map<string, ICommittee>();
  for (const c of committees) {
    committeeMap.set(c._id.toString(), c);
  }

  const result: UserWorkspace[] = [];
  for (const membership of memberships) {
    const committee = committeeMap.get(membership.committeeId.toString());
    if (committee) {
      result.push(toUserWorkspace(committee, membership));
    }
  }

  return result;
}
