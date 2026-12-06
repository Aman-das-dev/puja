import type { ICommittee } from "@/models/Committee";
import type { ICommitteeMembership } from "@/models/CommitteeMembership";
import type {
  SafeCommittee,
  SafeCommitteeMembership,
  UserWorkspace,
  FestivalType,
} from "@/types";

/**
 * Transforms an internal Mongoose Committee document into a SafeCommittee representation.
 */
export function toSafeCommittee(committee: ICommittee): SafeCommittee {
  return {
    id: committee._id.toString(),
    name: committee.name,
    slug: committee.slug,
    description: committee.description || "",
    festivalTypes: committee.festivalTypes as FestivalType[],
    customFestivalName: committee.customFestivalName,
    logoUrl: committee.logoUrl,
    contactEmail: committee.contactEmail,
    contactPhone: committee.contactPhone,
    city: committee.city,
    state: committee.state,
    country: committee.country,
    address: committee.address,
    createdBy: committee.createdBy.toString(),
    status: committee.status,
    createdAt: committee.createdAt.toISOString(),
    updatedAt: committee.updatedAt.toISOString(),
  };
}

/**
 * Transforms an internal Mongoose CommitteeMembership document into a SafeCommitteeMembership representation.
 */
export function toSafeCommitteeMembership(
  membership: ICommitteeMembership
): SafeCommitteeMembership {
  return {
    id: membership._id.toString(),
    userId: membership.userId.toString(),
    committeeId: membership.committeeId.toString(),
    role: membership.role,
    status: membership.status,
    joinedAt: membership.joinedAt.toISOString(),
  };
}

/**
 * Creates a composite UserWorkspace record from committee and membership data.
 */
export function toUserWorkspace(
  committee: ICommittee,
  membership: ICommitteeMembership
): UserWorkspace {
  return {
    committee: toSafeCommittee(committee),
    role: membership.role,
    membershipStatus: membership.status,
    joinedAt: membership.joinedAt.toISOString(),
  };
}
