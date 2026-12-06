import type { IMembershipApplication } from "@/models/MembershipApplication";
import type { IMembership } from "@/models/Membership";
import type { ICommittee } from "@/models/Committee";
import type { IUser } from "@/models/User";
import { getServerEnv } from "@/lib/env";
import type {
  SafeMembershipApplication,
  SafeMembership,
  PublicMembershipVerification,
} from "@/types";

/**
 * Sanitizes a MembershipApplication document for safe client-side consumption.
 */
export function toSafeMembershipApplication(
  app: IMembershipApplication,
  committee?: ICommittee | null,
  user?: IUser | null
): SafeMembershipApplication {
  return {
    id: app._id.toString(),
    userId: app.userId.toString(),
    userName: user?.name,
    userEmail: user?.email,
    committeeId: app.committeeId.toString(),
    committeeName: committee?.name,
    committeeSlug: committee?.slug,
    applicationNumber: app.applicationNumber,
    fullName: app.fullName,
    phone: app.phone,
    address: app.address,
    message: app.message,
    status: app.status,
    reviewedBy: app.reviewedBy ? app.reviewedBy.toString() : undefined,
    reviewedAt: app.reviewedAt ? app.reviewedAt.toISOString() : null,
    reviewNote: app.reviewNote,
    createdAt: app.createdAt.toISOString(),
    updatedAt: app.updatedAt.toISOString(),
  };
}

/**
 * Sanitizes an approved Membership document for safe client-side consumption.
 */
export function toSafeMembership(
  membership: IMembership,
  committee?: ICommittee | null,
  user?: IUser | null
): SafeMembership {
  const env = getServerEnv();

  return {
    id: membership._id.toString(),
    userId: membership.userId.toString(),
    userName: user?.name,
    committeeId: membership.committeeId.toString(),
    committeeName: committee?.name,
    committeeSlug: committee?.slug,
    festivalTypes: committee?.festivalTypes,
    applicationId: membership.applicationId
      ? membership.applicationId.toString()
      : undefined,
    membershipNumber: membership.membershipNumber,
    role: membership.role,
    status: membership.status,
    issuedAt: membership.issuedAt.toISOString(),
    validUntil: membership.validUntil
      ? membership.validUntil.toISOString()
      : null,
    approvedBy: membership.approvedBy.toString(),
    // Note: The digital card view on the frontend connects to the QR verification route.
    qrVerificationUrl: `${env.APP_URL}/verify/membership/${membership._id.toString()}`,
    createdAt: membership.createdAt.toISOString(),
  };
}

/**
 * Produces a strictly privacy-preserving public verification object from a verified membership.
 * Never exposes email, phone, address, review notes, user IDs, or internal secrets.
 */
export function toPublicVerification(
  membership: IMembership,
  committee: ICommittee,
  memberName: string
): PublicMembershipVerification {
  const isExpired =
    membership.validUntil && new Date(membership.validUntil) < new Date();

  return {
    valid:
      membership.status === "ACTIVE" &&
      committee.status === "ACTIVE" &&
      !isExpired,
    status: isExpired ? "EXPIRED" : membership.status,
    memberName,
    membershipNumber: membership.membershipNumber,
    committeeName: committee.name,
    festivalTypes: committee.festivalTypes,
    issuedAt: membership.issuedAt.toISOString(),
    validUntil: membership.validUntil
      ? membership.validUntil.toISOString()
      : null,
    verifiedAt: new Date().toISOString(),
  };
}
