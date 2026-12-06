import { connectToDatabase } from "@/lib/db";
import { Committee, type ICommittee } from "@/models/Committee";
import { CommitteeMembership, type ICommitteeMembership } from "@/models/CommitteeMembership";
import { generateUniqueCommitteeSlug } from "./slug";
import { logAuditEvent } from "@/lib/audit/audit-logger";
import { toUserWorkspace } from "./workspace-sanitize";
import type { CreateWorkspaceInput } from "@/lib/validation/workspace";
import type { SafeUser, UserWorkspace } from "@/types";

export interface CreateWorkspaceResult {
  workspace: UserWorkspace;
  committee: ICommittee;
  membership: ICommitteeMembership;
}

/**
 * Creates a committee workspace and automatically provisions the creator as COMMITTEE_ADMIN.
 * Implements atomic compensation: deletes the created committee if membership creation fails.
 */
export async function createCommitteeWorkspace(
  input: CreateWorkspaceInput,
  user: SafeUser,
  clientIp?: string
): Promise<CreateWorkspaceResult> {
  await connectToDatabase();

  const slug = await generateUniqueCommitteeSlug(input.name);

  // 1. Create the Committee document
  const committee = await Committee.create({
    name: input.name,
    slug,
    description: input.description || "",
    festivalTypes: input.festivalTypes,
    customFestivalName: input.customFestivalName,
    logoUrl: input.logoUrl,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    city: input.city,
    state: input.state,
    country: input.country || "India",
    address: input.address,
    createdBy: user.id,
    status: "ACTIVE",
  });

  // 2. Provision creator with COMMITTEE_ADMIN role
  let membership: ICommitteeMembership;
  try {
    membership = await CommitteeMembership.create({
      userId: user.id,
      committeeId: committee._id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
      joinedAt: new Date(),
    });
  } catch (membershipError) {
    // Compensation: delete the orphaned committee
    await Committee.deleteOne({ _id: committee._id }).catch(() => {});
    throw new Error(
      `Failed to initialize committee administrator: ${(membershipError as Error).message}`
    );
  }

  // 3. Record audit log entry
  await logAuditEvent({
    userId: user.id,
    committeeId: committee._id.toString(),
    action: "WORKSPACE_CREATED",
    metadata: {
      slug: committee.slug,
      name: committee.name,
      festivalTypes: committee.festivalTypes,
    },
    ipAddress: clientIp,
  });

  return {
    workspace: toUserWorkspace(committee, membership),
    committee,
    membership,
  };
}
