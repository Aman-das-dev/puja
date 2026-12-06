import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User } from "../src/models/User.ts";
import { Session } from "../src/models/Session.ts";
import { Committee, type ICommittee } from "../src/models/Committee.ts";
import { CommitteeMembership } from "../src/models/CommitteeMembership.ts";
import { MembershipApplication } from "../src/models/MembershipApplication.ts";
import { Membership } from "../src/models/Membership.ts";
import { MembershipSequence } from "../src/models/MembershipSequence.ts";
import { AuditLog } from "../src/models/AuditLog.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";
import { hashPassword } from "../src/lib/auth/password.ts";
import { allocateNextMembershipNumber, deriveCommitteePrefix } from "../src/lib/membership/membership-number.ts";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/pujasphere";

let ipCounter = 700;
function testFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", `10.70.0.${ipCounter++}`);
  }
  return fetch(url, { ...options, headers });
}

describe("Phase 4: Membership Management & Digital ID Cards", () => {
  let adminA: { id: string; sessionToken: string; email: string };
  let adminB: { id: string; sessionToken: string; email: string };
  let applicantUser: { id: string; sessionToken: string; email: string; name: string };
  let unverifiedUser: { id: string; sessionToken: string; email: string };
  let suspendedUser: { id: string; sessionToken: string; email: string };

  let committeeA: { id: string; slug: string; name: string };
  let committeeB: { id: string; slug: string; name: string };

  let createdAppId: string = "";
  let approvedMembershipId: string = "";
  let approvedMembershipNumber: string = "";

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGODB_URI);
    }

    // Clean up Phase 4 test collections
    await Committee.deleteMany({ name: { $regex: /^P4-/i } });
    await CommitteeMembership.deleteMany({});
    await MembershipApplication.deleteMany({});
    await Membership.deleteMany({});
    await MembershipSequence.deleteMany({});
    await User.deleteMany({ email: { $regex: /^p4\.test/i } });

    const passwordHash = await hashPassword("StrongPassword123!");

    // 1. Create Admin User A
    const docAdminA = await User.create({
      name: "Admin Alpha",
      email: "p4.test.admina@example.com",
      normalizedEmail: "p4.test.admina@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenAdminA = generateRandomToken(32);
    await Session.create({
      userId: docAdminA._id,
      tokenHash: hashToken(tokenAdminA),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    adminA = { id: docAdminA._id.toString(), sessionToken: tokenAdminA, email: docAdminA.email };

    // 2. Create Admin User B
    const docAdminB = await User.create({
      name: "Admin Beta",
      email: "p4.test.adminb@example.com",
      normalizedEmail: "p4.test.adminb@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenAdminB = generateRandomToken(32);
    await Session.create({
      userId: docAdminB._id,
      tokenHash: hashToken(tokenAdminB),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    adminB = { id: docAdminB._id.toString(), sessionToken: tokenAdminB, email: docAdminB.email };

    // 3. Create Applicant User (Verified, Active, no committee memberships yet)
    const docApplicant = await User.create({
      name: "Siddhartha Sen",
      email: "p4.test.applicant@example.com",
      normalizedEmail: "p4.test.applicant@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
      phone: "+91 98765 11111",
    });
    const tokenApplicant = generateRandomToken(32);
    await Session.create({
      userId: docApplicant._id,
      tokenHash: hashToken(tokenApplicant),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    applicantUser = {
      id: docApplicant._id.toString(),
      sessionToken: tokenApplicant,
      email: docApplicant.email,
      name: docApplicant.name,
    };

    // 4. Create Unverified User
    const docUnverified = await User.create({
      name: "Unverified Person",
      email: "p4.test.unverified@example.com",
      normalizedEmail: "p4.test.unverified@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "VOLUNTEER",
      accountStatus: "PENDING_EMAIL_VERIFICATION",
      emailVerifiedAt: null,
    });
    const tokenUnverified = generateRandomToken(32);
    await Session.create({
      userId: docUnverified._id,
      tokenHash: hashToken(tokenUnverified),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    unverifiedUser = {
      id: docUnverified._id.toString(),
      sessionToken: tokenUnverified,
      email: docUnverified.email,
    };

    // 5. Create Suspended User
    const docSuspended = await User.create({
      name: "Suspended Person",
      email: "p4.test.suspended@example.com",
      normalizedEmail: "p4.test.suspended@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "DONOR",
      accountStatus: "SUSPENDED",
      emailVerifiedAt: new Date(),
    });
    const tokenSuspended = generateRandomToken(32);
    await Session.create({
      userId: docSuspended._id,
      tokenHash: hashToken(tokenSuspended),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    suspendedUser = {
      id: docSuspended._id.toString(),
      sessionToken: tokenSuspended,
      email: docSuspended.email,
    };

    // 6. Create Committee A (Administered by Admin A)
    const commDocA = await Committee.create({
      name: "P4-Cuttack Durga Puja",
      slug: "p4-cuttack-durga-puja",
      description: "Historic Durga Puja Committee in Cuttack",
      festivalTypes: ["DURGA_PUJA"],
      city: "Cuttack",
      state: "Odisha",
      country: "India",
      createdBy: docAdminA._id,
      status: "ACTIVE",
    });
    committeeA = { id: commDocA._id.toString(), slug: commDocA.slug, name: commDocA.name };
    await CommitteeMembership.create({
      userId: docAdminA._id,
      committeeId: commDocA._id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
    });

    // 7. Create Committee B (Administered by Admin B)
    const commDocB = await Committee.create({
      name: "P4-Bhubaneswar Saraswati Puja",
      slug: "p4-bhubaneswar-saraswati-puja",
      description: "Saraswati Puja Celebrations in Bhubaneswar",
      festivalTypes: ["SARASWATI_PUJA"],
      city: "Bhubaneswar",
      state: "Odisha",
      country: "India",
      createdBy: docAdminB._id,
      status: "ACTIVE",
    });
    committeeB = { id: commDocB._id.toString(), slug: commDocB.slug, name: commDocB.name };
    await CommitteeMembership.create({
      userId: docAdminB._id,
      committeeId: commDocB._id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
    });
  });

  // -------------------------------------------------------------
  // 1. Membership Application Workflow
  // -------------------------------------------------------------
});
