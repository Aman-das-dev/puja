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
