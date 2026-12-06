import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Committee, type ICommittee } from "@/models/Committee";
import { CommitteeMembership } from "@/models/CommitteeMembership";
import { MembershipApplication } from "@/models/MembershipApplication";
import { Membership, type IMembership } from "@/models/Membership";
import { User, type IUser } from "@/models/User";
import { AuthError } from "./authorization";
import { requireCommitteeAdmin } from "./committee-auth";
import {
  allocateNextMembershipNumber,
  allocateApplicationNumber,
} from "@/lib/membership/membership-number";
import { generateQrVerificationToken } from "@/lib/membership/qr-token";
import { logAuditEvent } from "@/lib/audit/audit-logger";
import {
  sendApplicationSubmittedEmail,
  sendApplicationApprovedEmail,
  sendApplicationRejectedEmail,
} from "@/lib/email/email-service";
import {
  toSafeMembershipApplication,
  toSafeMembership,
} from "@/lib/membership/membership-sanitize";
import { sendNotification } from "@/lib/notifications/notification-service";
import type {
  SafeUser,
  SafeMembershipApplication,
  SafeMembership,
} from "@/types";
import type { ApplyMembershipInput } from "@/lib/validation/membership";

/**
 * Submits a new membership application for a specific committee workspace.
 */
export async function submitMembershipApplication(
  user: SafeUser,
  committee: ICommittee,
  input: ApplyMembershipInput,
  ipAddress?: string,
  userAgent?: string
): Promise<SafeMembershipApplication> {
  await connectToDatabase();

  // 1. Check if user already has an ACTIVE membership in this committee
  const existingMembership = await CommitteeMembership.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "ACTIVE",
  });

  if (existingMembership) {
    throw new AuthError(
      "You are already an active member of this committee workspace.",
      409
    );
  }

  // 2. Check if user already has a PENDING application in this committee
  const existingPendingApp = await MembershipApplication.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "PENDING",
  });

  if (existingPendingApp) {
    throw new AuthError(
      "You already have a pending membership application for this committee.",
      409
    );
  }

  // 3. Allocate unique application tracking number
  const applicationNumber = await allocateApplicationNumber(committee._id);

  // 4. Create application
  const appDoc = await MembershipApplication.create({
    userId: user.id,
    committeeId: committee._id,
    applicationNumber,
    fullName: input.fullName.trim(),
    phone: input.phone?.trim() || undefined,
    address: input.address?.trim() || undefined,
    message: input.message?.trim() || undefined,
    status: "PENDING",
  });

  // 5. Audit Log
  await logAuditEvent({
    userId: user.id,
    committeeId: committee._id.toString(),
    action: "MEMBERSHIP_APPLICATION_SUBMITTED",
    metadata: {
      applicationNumber,
      fullName: input.fullName,
      userAgent,
    },
    ipAddress,
  });

  // 6. Non-blocking email confirmation
  sendApplicationSubmittedEmail(
    user.email,
    user.name,
    committee.name,
    applicationNumber
  ).catch(() => {});

  return toSafeMembershipApplication(appDoc, committee);
}

/**
 * Reviews a membership application (Approve or Reject).
 * Restricted to active COMMITTEE_ADMIN members of the target committee.
 * Prevents self-approval.
 */
export async function reviewMembershipApplication(
  adminUser: SafeUser,
  slugOrId: string,
  applicationId: string,
  action: "APPROVE" | "REJECT",
  reviewNote?: string,
  ipAddress?: string,
  userAgent?: string
): Promise<{
  application: SafeMembershipApplication;
  membership?: SafeMembership;
}> {
  // 1. Enforce COMMITTEE_ADMIN in the specific committee
  const { committee } = await requireCommitteeAdmin(slugOrId);

  await connectToDatabase();

  // 2. Retrieve the application scoped to this committee (strict tenant isolation)
  const appDoc = await MembershipApplication.findOne({
    _id: applicationId,
    committeeId: committee._id,
  });

  if (!appDoc) {
    throw new AuthError("Membership application not found", 404);
  }

  if (appDoc.status !== "PENDING") {
    throw new AuthError(
      `Application is already ${appDoc.status.toLowerCase()} and cannot be modified.`,
      400
    );
  }

  // 3. Strict Self-Approval Prevention
  if (appDoc.userId.toString() === adminUser.id) {
    throw new AuthError(
      "Self-approval is forbidden. Committee administrators cannot review their own application.",
      403
    );
  }

  const applicant = await User.findById(appDoc.userId);
  if (!applicant) {
    throw new AuthError("Applicant account no longer exists", 404);
  }

  const now = new Date();

  // 4. Handle Rejection
  if (action === "REJECT") {
    appDoc.status = "REJECTED";
    appDoc.reviewedBy = new mongoose.Types.ObjectId(adminUser.id);
    appDoc.reviewedAt = now;
    appDoc.reviewNote = reviewNote?.trim() || undefined;
    await appDoc.save();

    await logAuditEvent({
      userId: adminUser.id,
      committeeId: committee._id.toString(),
      action: "MEMBERSHIP_APPLICATION_REJECTED",
      metadata: {
        applicationId,
        applicantUserId: appDoc.userId.toString(),
        reviewNote,
        userAgent,
      },
      ipAddress,
    });

    sendApplicationRejectedEmail(
      applicant.email,
      applicant.name,
      committee.name,
      reviewNote
    ).catch(() => {});

    sendNotification({
      recipientUserId: appDoc.userId.toString(),
      committeeId: committee._id.toString(),
      category: "MEMBERSHIP",
      title: "Membership Application Update",
      message: `Your membership application for ${committee.name} was not approved.${reviewNote ? ` Note: ${reviewNote}` : ""}`,
      destinationPath: "/memberships",
      deduplicationKey: `membership-rejected-${appDoc._id.toString()}`,
      metadata: { applicationId: appDoc._id.toString() },
    }).catch(() => {});

    return { application: toSafeMembershipApplication(appDoc, committee, applicant) };
  }

  // 5. Handle Approval
  // Atomically generate member number & cryptographic QR token
  const membershipNumber = await allocateNextMembershipNumber(committee);
  const { tokenHash } = generateQrVerificationToken();

  // Create or update CommitteeMembership relationship
  await CommitteeMembership.findOneAndUpdate(
    {
      userId: appDoc.userId,
      committeeId: committee._id,
    },
    {
      $set: {
        role: "COMMITTEE_MEMBER",
        status: "ACTIVE",
        joinedAt: now,
      },
    },
    {
      upsert: true,
      returnDocument: "after",
    }
  );

  // Create Membership record
  const membershipDoc = await Membership.create({
    userId: appDoc.userId,
    committeeId: committee._id,
    applicationId: appDoc._id,
    membershipNumber,
    role: "COMMITTEE_MEMBER",
    status: "ACTIVE",
    issuedAt: now,
    approvedBy: new mongoose.Types.ObjectId(adminUser.id),
    qrTokenHash: tokenHash,
    qrTokenCreatedAt: now,
  });

  // Mark application as APPROVED
  appDoc.status = "APPROVED";
  appDoc.reviewedBy = new mongoose.Types.ObjectId(adminUser.id);
  appDoc.reviewedAt = now;
  appDoc.reviewNote = reviewNote?.trim() || undefined;
  await appDoc.save();

  await logAuditEvent({
    userId: adminUser.id,
    committeeId: committee._id.toString(),
    action: "MEMBERSHIP_APPLICATION_APPROVED",
    metadata: {
      applicationId,
      applicantUserId: appDoc.userId.toString(),
      membershipNumber,
      userAgent,
    },
    ipAddress,
  });

  sendApplicationApprovedEmail(
    applicant.email,
    applicant.name,
    committee.name,
    membershipNumber
  ).catch(() => {});

  sendNotification({
    recipientUserId: appDoc.userId.toString(),
    committeeId: committee._id.toString(),
    category: "MEMBERSHIP",
    title: "Membership Application Approved",
    message: `Your membership application for ${committee.name} has been approved! Your member number is ${membershipNumber}.`,
    destinationPath: "/memberships",
    deduplicationKey: `membership-approved-${appDoc._id.toString()}`,
    metadata: { applicationId: appDoc._id.toString(), membershipNumber },
  }).catch(() => {});

  const safeMembership = toSafeMembership(membershipDoc, committee, applicant);

  return {
    application: toSafeMembershipApplication(appDoc, committee, applicant),
    membership: safeMembership,
  };
}

/**
 * Lists all membership applications for a committee.
 * Restricted to authorized committee administrators.
 */
export async function listCommitteeApplications(
  adminUser: SafeUser,
  slugOrId: string,
  statusFilter?: string
): Promise<SafeMembershipApplication[]> {
  const { committee } = await requireCommitteeAdmin(slugOrId);

  await connectToDatabase();

  const query: Record<string, unknown> = {
    committeeId: committee._id,
  };
  if (statusFilter) {
    query.status = statusFilter;
  }

  const apps = await MembershipApplication.find(query).sort({ createdAt: -1 });
  if (!apps.length) return [];

  const userIds = apps.map((a) => a.userId);
  const users = await User.find({ _id: { $in: userIds } });
  const userMap = new Map<string, IUser>();
  users.forEach((u) => userMap.set(u._id.toString(), u));

  return apps.map((a) =>
    toSafeMembershipApplication(a, committee, userMap.get(a.userId.toString()))
  );
}

/**
 * Lists the official committee member roster.
 * Restricted to authorized committee administrators.
 */
export async function listCommitteeMembers(
  adminUser: SafeUser,
  slugOrId: string
): Promise<SafeMembership[]> {
  const { committee } = await requireCommitteeAdmin(slugOrId);

  await connectToDatabase();

  const memberships = await Membership.find({
    committeeId: committee._id,
  }).sort({ membershipNumber: 1 });

  if (!memberships.length) return [];

  const userIds = memberships.map((m) => m.userId);
  const users = await User.find({ _id: { $in: userIds } });
  const userMap = new Map<string, IUser>();
  users.forEach((u) => userMap.set(u._id.toString(), u));

  return memberships.map((m) =>
    toSafeMembership(m, committee, userMap.get(m.userId.toString()))
  );
}

/**
 * Returns all active memberships belonging to the current user.
 */
export async function getUserMemberships(
  userId: string
): Promise<SafeMembership[]> {
  await connectToDatabase();

  const memberships = await Membership.find({
    userId,
  }).sort({ issuedAt: -1 });

  if (!memberships.length) return [];

  const committeeIds = memberships.map((m) => m.committeeId);
  const committees = await Committee.find({ _id: { $in: committeeIds } });
  const commMap = new Map<string, ICommittee>();
  committees.forEach((c) => commMap.set(c._id.toString(), c));

  const user = await User.findById(userId);

  return memberships.map((m) =>
    toSafeMembership(m, commMap.get(m.committeeId.toString()), user)
  );
}

/**
 * Retrieves a single membership record with strict authorization checks.
 * Authorized if:
 * 1. Current user is the owner of the membership, OR
 * 2. Current user is an active COMMITTEE_ADMIN for the committee.
 */
export async function getAuthorizedMembership(
  user: SafeUser,
  membershipId: string
): Promise<{
  membership: IMembership;
  committee: ICommittee;
  memberUser: IUser;
}> {
  await connectToDatabase();

  const membership = await Membership.findById(membershipId);
  if (!membership) {
    throw new AuthError("Membership record not found", 404);
  }

  const committee = await Committee.findById(membership.committeeId);
  if (!committee) {
    throw new AuthError("Committee workspace not found", 404);
  }

  const isOwner = membership.userId.toString() === user.id;

  if (!isOwner) {
    // Check if user is COMMITTEE_ADMIN of this committee
    const adminMembership = await CommitteeMembership.findOne({
      userId: user.id,
      committeeId: committee._id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
    });

    if (!adminMembership) {
      throw new AuthError(
        "Access denied: You are not authorized to view or download this membership card",
        403
      );
    }
  }

  const memberUser = await User.findById(membership.userId);
  if (!memberUser) {
    throw new AuthError("Member account not found", 404);
  }

  return { membership, committee, memberUser };
}
