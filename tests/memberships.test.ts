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
  describe("Membership Application Submission", () => {
    it("verified active user can submit a membership application", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${applicantUser.sessionToken}`,
          },
          body: JSON.stringify({
            fullName: "Siddhartha Sen",
            phone: "+91 98765 11111",
            address: "Ring Road, Cuttack",
            message: "I wish to participate in pandal decoration and cultural programs.",
          }),
        }
      );

      assert.equal(res.status, 201);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.ok(body.data.application.id);
      assert.ok(body.data.application.applicationNumber.startsWith("APP-"));
      assert.equal(body.data.application.status, "PENDING");
      assert.equal(body.data.application.fullName, "Siddhartha Sen");

      createdAppId = body.data.application.id;

      // Verify Audit Log recorded
      const audit = await AuditLog.findOne({
        committeeId: committeeA.id,
        action: "MEMBERSHIP_APPLICATION_SUBMITTED",
      });
      assert.ok(audit);
      assert.equal(audit.userId.toString(), applicantUser.id);
    });

    it("duplicate pending application by same user in same committee is rejected (409)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${applicantUser.sessionToken}`,
          },
          body: JSON.stringify({
            fullName: "Siddhartha Sen Duplicate",
          }),
        }
      );

      assert.equal(res.status, 409);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.match(body.message, /already have a pending membership application/i);
    });

    it("unauthenticated user cannot apply (401)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fullName: "Ghost Applicant" }),
        }
      );
      assert.equal(res.status, 401);
    });

    it("unverified user cannot apply (403)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${unverifiedUser.sessionToken}`,
          },
          body: JSON.stringify({ fullName: "Unverified Person" }),
        }
      );
      assert.equal(res.status, 403);
    });

    it("suspended user cannot apply (rejected with 401 or 403)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${suspendedUser.sessionToken}`,
          },
          body: JSON.stringify({ fullName: "Suspended Person" }),
        }
      );
      assert.ok(res.status === 401 || res.status === 403);
    });

    it("active member cannot apply for membership in the same committee (409)", async () => {
      // Admin A already has an active membership in Committee A
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({ fullName: "Admin Alpha Self Application" }),
        }
      );
      assert.equal(res.status, 409);
    });

    it("invalid form data missing fullName is rejected (400)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeB.slug}/membership-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${applicantUser.sessionToken}`,
          },
          body: JSON.stringify({ fullName: " " }),
        }
      );
      assert.equal(res.status, 400);
    });
  });

  // -------------------------------------------------------------
  // 2. Administrator Review & Approval Workflows
  // -------------------------------------------------------------
  describe("Administrator Review & Approval", () => {
    it("Committee A admin can view application in queue", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          headers: {
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      const app = body.data.applications.find(
        (a: { id: string }) => a.id === createdAppId
      );
      assert.ok(app);
      assert.equal(app.fullName, "Siddhartha Sen");
    });

    it("ordinary applicant or non-admin cannot view applications queue (403)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          headers: {
            Cookie: `pujasphere_session=${applicantUser.sessionToken}`,
          },
        }
      );
      assert.equal(res.status, 403);
    });

    it("Committee B admin cannot view Committee A applications (403)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          headers: {
            Cookie: `pujasphere_session=${adminB.sessionToken}`,
          },
        }
      );
      assert.equal(res.status, 403);
    });

    it("Committee B admin cannot approve Committee A application (403)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications/${createdAppId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminB.sessionToken}`,
          },
          body: JSON.stringify({ action: "APPROVE" }),
        }
      );
      assert.equal(res.status, 403);
    });

    it("self-approval is prevented if admin submits and tries to approve own application (403)", async () => {
      // Create a pending application manually for adminA in Committee B (where Admin A is not admin)
      const fakeApp = await MembershipApplication.create({
        userId: adminA.id,
        committeeId: committeeA.id,
        applicationNumber: "APP-SELF-001",
        fullName: "Admin Alpha Self",
        status: "PENDING",
      });

      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications/${fakeApp._id.toString()}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({ action: "APPROVE" }),
        }
      );
      assert.equal(res.status, 403);
      const body = await res.json();
      assert.match(body.message, /Self-approval is forbidden/i);

      // Clean up fake app
      await fakeApp.deleteOne();
    });

    it("authorized Committee A admin can APPROVE application and issue membership pass", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications/${createdAppId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            action: "APPROVE",
            reviewNote: "Approved after locality verification.",
          }),
        }
      );

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.equal(body.data.application.status, "APPROVED");
      assert.ok(body.data.membership);
      assert.equal(body.data.membership.role, "COMMITTEE_MEMBER");
      assert.equal(body.data.membership.status, "ACTIVE");

      approvedMembershipId = body.data.membership.id;
      approvedMembershipNumber = body.data.membership.membershipNumber;

      // Ensure membershipNumber matches PREFIX-YEAR-M-0001
      const year = new Date().getFullYear();
      assert.match(
        approvedMembershipNumber,
        new RegExp(`^[A-Z0-9]+-${year}-M-\\d{4}$`)
      );

      // Verify CommitteeMembership was created with COMMITTEE_MEMBER role
      const memberRel = await CommitteeMembership.findOne({
        userId: applicantUser.id,
        committeeId: committeeA.id,
      });
      assert.ok(memberRel);
      assert.equal(memberRel.role, "COMMITTEE_MEMBER");
      assert.equal(memberRel.status, "ACTIVE");

      // Verify Membership record in DB has a hashed QR token (never raw)
      const membershipDoc = await Membership.findById(approvedMembershipId);
      assert.ok(membershipDoc);
      assert.ok(membershipDoc.qrTokenHash);
      assert.equal(membershipDoc.qrTokenHash.length, 64);

      // Verify audit log entry
      const audit = await AuditLog.findOne({
        committeeId: committeeA.id,
        action: "MEMBERSHIP_APPLICATION_APPROVED",
      });
      assert.ok(audit);
    });

    it("already-reviewed application cannot be reviewed again (400)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications/${createdAppId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({ action: "REJECT" }),
        }
      );
      assert.equal(res.status, 400);
    });

    it("authorized admin can REJECT an application without creating membership", async () => {
      // Create a second applicant
      const passwordHash = await hashPassword("StrongPassword123!");
      const docOther = await User.create({
        name: "Second Applicant",
        email: "p4.test.other@example.com",
        normalizedEmail: "p4.test.other@example.com",
        passwordHash,
        globalRole: "USER",
        registrationCategory: "VOLUNTEER",
        accountStatus: "ACTIVE",
        emailVerifiedAt: new Date(),
      });
      const tokenOther = generateRandomToken(32);
      await Session.create({
        userId: docOther._id,
        tokenHash: hashToken(tokenOther),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      // Submit application
      const submitRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${tokenOther}`,
          },
          body: JSON.stringify({ fullName: "Second Applicant" }),
        }
      );
      assert.equal(submitRes.status, 201);
      const submitBody = await submitRes.json();
      const otherAppId = submitBody.data.application.id;

      // Reject application
      const rejectRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/membership-applications/${otherAppId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            action: "REJECT",
            reviewNote: "Applications are closed for this sub-committee.",
          }),
        }
      );

      assert.equal(rejectRes.status, 200);
      const rejectBody = await rejectRes.json();
      assert.equal(rejectBody.data.application.status, "REJECTED");
      assert.equal(rejectBody.data.membership, undefined);

      // Verify no Membership record exists
      const memDoc = await Membership.findOne({ userId: docOther._id, committeeId: committeeA.id });
      assert.equal(memDoc, null);

      // Verify audit log entry
      const audit = await AuditLog.findOne({
        committeeId: committeeA.id,
        action: "MEMBERSHIP_APPLICATION_REJECTED",
      });
      assert.ok(audit);
    });
  });

  // -------------------------------------------------------------
  // 3. Member Roster & Personal Dashboard
  // -------------------------------------------------------------
  describe("Member Roster & Dashboard", () => {
    it("Committee A admin sees approved member in committee roster", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/members`,
        {
          headers: {
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      const member = body.data.members.find(
        (m: { id: string }) => m.id === approvedMembershipId
      );
      assert.ok(member);
      assert.equal(member.membershipNumber, approvedMembershipNumber);
      assert.equal(member.userName, "Siddhartha Sen");
    });

    it("Committee B admin does not see Committee A members in roster (tenant isolation)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeB.slug}/members`,
        {
          headers: {
            Cookie: `pujasphere_session=${adminB.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const body = await res.json();
      const ids = body.data.members.map((m: { id: string }) => m.id);
      assert.ok(!ids.includes(approvedMembershipId), "Committee B must not include Committee A member");
    });

    it("User sees their own membership pass in personal dashboard", async () => {
      const res = await testFetch(`${BASE_URL}/api/memberships`, {
        headers: {
          Cookie: `pujasphere_session=${applicantUser.sessionToken}`,
        },
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      const pass = body.data.memberships.find(
        (m: { id: string }) => m.id === approvedMembershipId
      );
      assert.ok(pass);
      assert.equal(pass.membershipNumber, approvedMembershipNumber);
      assert.equal(pass.committeeName, committeeA.name);
    });

    it("User does not see other users' memberships", async () => {
      const res = await testFetch(`${BASE_URL}/api/memberships`, {
        headers: {
          Cookie: `pujasphere_session=${adminB.sessionToken}`,
        },
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      const ids = body.data.memberships.map((m: { id: string }) => m.id);
      assert.ok(!ids.includes(approvedMembershipId), "User B must not see Applicant's membership pass");
    });
  });

  // -------------------------------------------------------------
  // 4. Sequential Membership Numbering Under Concurrency
  // -------------------------------------------------------------
  describe("Sequential Membership Numbering Under Concurrency", () => {
    it("allocates sequential, non-colliding numbers concurrently", async () => {
      const year = new Date().getFullYear();
      const prefix = deriveCommitteePrefix({ name: "Cuttack Durga Puja", slug: "cuttack-durga-puja" } as unknown as ICommittee);

      // Run 5 concurrent sequence allocations
      const numbers = await Promise.all([
        allocateNextMembershipNumber({ _id: new mongoose.Types.ObjectId(committeeA.id), name: "Cuttack Durga Puja", slug: "cuttack-durga-puja" } as unknown as ICommittee, year),
        allocateNextMembershipNumber({ _id: new mongoose.Types.ObjectId(committeeA.id), name: "Cuttack Durga Puja", slug: "cuttack-durga-puja" } as unknown as ICommittee, year),
        allocateNextMembershipNumber({ _id: new mongoose.Types.ObjectId(committeeA.id), name: "Cuttack Durga Puja", slug: "cuttack-durga-puja" } as unknown as ICommittee, year),
        allocateNextMembershipNumber({ _id: new mongoose.Types.ObjectId(committeeA.id), name: "Cuttack Durga Puja", slug: "cuttack-durga-puja" } as unknown as ICommittee, year),
        allocateNextMembershipNumber({ _id: new mongoose.Types.ObjectId(committeeA.id), name: "Cuttack Durga Puja", slug: "cuttack-durga-puja" } as unknown as ICommittee, year),
      ]);

      // All 5 numbers must be unique
      const uniqueSet = new Set(numbers);
      assert.equal(uniqueSet.size, 5, "All allocated numbers must be unique under concurrency");

      // Verify sequence format
      for (const num of numbers) {
        assert.match(num, new RegExp(`^${prefix}-${year}-M-\\d{4}$`));
      }
    });

    it("separate committees maintain independent sequence counters", async () => {
      const year = new Date().getFullYear();
      const numA = await allocateNextMembershipNumber(
        { _id: new mongoose.Types.ObjectId(committeeA.id), name: committeeA.name, slug: committeeA.slug } as unknown as ICommittee,
        year
      );
      const numB = await allocateNextMembershipNumber(
        { _id: new mongoose.Types.ObjectId(committeeB.id), name: committeeB.name, slug: committeeB.slug } as unknown as ICommittee,
        year
      );

      assert.notEqual(numA, numB);
      assert.ok(numB.startsWith(deriveCommitteePrefix({ name: committeeB.name, slug: committeeB.slug } as unknown as ICommittee)));
    });
  });

  // -------------------------------------------------------------
  // 5. QR Verification & Privacy Protection
  // -------------------------------------------------------------
  describe("QR-Based Verification & Privacy Protection", () => {
    it("valid active membership verifies successfully via public API with zero PII leakage", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/membership-verification/${approvedMembershipId}`
      );

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.equal(body.data.verification.valid, true);
      assert.equal(body.data.verification.status, "ACTIVE");
      assert.equal(body.data.verification.memberName, "Siddhartha Sen");
      assert.equal(body.data.verification.membershipNumber, approvedMembershipNumber);
      assert.equal(body.data.verification.committeeName, committeeA.name);

      // Verify NO PII leaked
      const rawBody = JSON.stringify(body);
      assert.ok(!rawBody.includes("p4.test.applicant@example.com"), "Must not leak email");
      assert.ok(!rawBody.includes("98765 11111"), "Must not leak phone");
      assert.ok(!rawBody.includes("Ring Road"), "Must not leak address");
      assert.ok(!rawBody.includes("pandal decoration"), "Must not leak review notes/statements");
      assert.ok(!rawBody.includes("COMMITTEE_MEMBER"), "Must not leak role internally");
    });

    it("unknown or invalid token returns 404", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/membership-verification/invalid-token-12345`
      );
      assert.equal(res.status, 404);
      const body = await res.json();
      assert.equal(body.success, false);
    });

    it("suspended membership returns valid: false in verification", async () => {
      // Temporarily set membership to SUSPENDED
      await Membership.findByIdAndUpdate(approvedMembershipId, { status: "SUSPENDED" });

      const res = await testFetch(
        `${BASE_URL}/api/membership-verification/${approvedMembershipId}`
      );

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.data.verification.valid, false);
      assert.equal(body.data.verification.status, "SUSPENDED");

      // Restore to ACTIVE
      await Membership.findByIdAndUpdate(approvedMembershipId, { status: "ACTIVE" });
    });
  });

  // -------------------------------------------------------------
  // 6. PDF Card Downloads & Security
  // -------------------------------------------------------------
  describe("PDF Membership Card Downloads", () => {
    it("authorized member can download their PDF card", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/memberships/${approvedMembershipId}/card`,
        {
          headers: {
            Cookie: `pujasphere_session=${applicantUser.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      assert.equal(res.headers.get("content-type"), "application/pdf");
      const disposition = res.headers.get("content-disposition");
      assert.ok(disposition?.includes("pujasphere-card-"));

      const buffer = await res.arrayBuffer();
      const magicBytes = Buffer.from(buffer.slice(0, 4)).toString("utf8");
      assert.equal(magicBytes, "%PDF", "Must be valid PDF document starting with %PDF");

      // Verify audit log
      const audit = await AuditLog.findOne({
        committeeId: committeeA.id,
        action: "MEMBERSHIP_CARD_DOWNLOADED",
      });
      assert.ok(audit);
    });

    it("committee admin can also download member's PDF card", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/memberships/${approvedMembershipId}/card`,
        {
          headers: {
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      assert.equal(res.headers.get("content-type"), "application/pdf");
    });

    it("unauthorized user cannot download another user's PDF card (403)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/memberships/${approvedMembershipId}/card`,
        {
          headers: {
            Cookie: `pujasphere_session=${adminB.sessionToken}`, // Admin B is not admin of committee A
          },
        }
      );

      assert.equal(res.status, 403);
    });

    it("unauthenticated user cannot download PDF card (401)", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/memberships/${approvedMembershipId}/card`
      );
      assert.equal(res.status, 401);
    });

    it("suspended membership cannot receive an active PDF card (400)", async () => {
      await Membership.findByIdAndUpdate(approvedMembershipId, { status: "SUSPENDED" });

      const res = await testFetch(
        `${BASE_URL}/api/memberships/${approvedMembershipId}/card`,
        {
          headers: {
            Cookie: `pujasphere_session=${applicantUser.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 400);

      // Restore to ACTIVE
      await Membership.findByIdAndUpdate(approvedMembershipId, { status: "ACTIVE" });
    });
  });

  after(async () => {
    try {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(MONGODB_URI);
      }
      await Committee.deleteMany({ name: { $regex: /^P4-/i } });
      await CommitteeMembership.deleteMany({});
      await MembershipApplication.deleteMany({});
      await Membership.deleteMany({});
      await MembershipSequence.deleteMany({});
      const testUsers = await User.find({ email: { $regex: /^p4\.test/i } }, { _id: 1 });
      const userIds = testUsers.map((u) => u._id);
      await Session.deleteMany({ userId: { $in: userIds } });
      await User.deleteMany({ email: { $regex: /^p4\.test/i } });
    } catch {
      // Teardown safety
    } finally {
      await mongoose.disconnect().catch(() => {});
    }
  });
});
