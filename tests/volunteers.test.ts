import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User } from "../src/models/User.ts";
import { Session } from "../src/models/Session.ts";
import { Committee } from "../src/models/Committee.ts";
import { CommitteeMembership } from "../src/models/CommitteeMembership.ts";
import { Shift } from "../src/models/Shift.ts";
import { ShiftAssignment } from "../src/models/ShiftAssignment.ts";
import { ShiftAttendance } from "../src/models/ShiftAttendance.ts";
import { VolunteerApplication } from "../src/models/VolunteerApplication.ts";
import { VolunteerAssignment } from "../src/models/VolunteerAssignment.ts";
import { AuditLog } from "../src/models/AuditLog.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";
import { hashPassword } from "../src/lib/auth/password.ts";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/pujasphere";

let ipCounter = 900;
function testFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", `10.90.0.${ipCounter++}`);
  }
  return fetch(url, { ...options, headers });
}

describe("Phase 6: Volunteer Management & Shift Scheduling", () => {
  let coordinatorA: { id: string; sessionToken: string; email: string };
  let adminA: { id: string; sessionToken: string; email: string };
  let coordinatorB: { id: string; sessionToken: string; email: string };
  let volunteer1: { id: string; sessionToken: string; email: string };
  let volunteer2: { id: string; sessionToken: string; email: string };
  let regularUser: { id: string; sessionToken: string; email: string };

  let committeeA: { id: string; slug: string; name: string };
  let committeeB: { id: string; slug: string; name: string };

  let createdApplicationId: string = "";
  let createdShiftId: string = "";
  let createdAssignmentId: string = "";

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGODB_URI);
    }

    // Clean up previous test data
    await ShiftAttendance.deleteMany({});
    await ShiftAssignment.deleteMany({});
    await Shift.deleteMany({ title: { $regex: /^P6-/i } });
    await VolunteerAssignment.deleteMany({});
    await VolunteerApplication.deleteMany({});
    await CommitteeMembership.deleteMany({
      committeeId: {
        $in: await Committee.find({
          $or: [{ name: { $regex: /^P6-/i } }, { slug: { $regex: /^p6-/i } }],
        }).distinct("_id"),
      },
    });
    await Committee.deleteMany({
      $or: [{ name: { $regex: /^P6-/i } }, { slug: { $regex: /^p6-/i } }],
    });
    await User.deleteMany({ email: { $regex: /^p6\.test/i } });

    const passwordHash = await hashPassword("StrongPassword123!");

    // 1. Create Committee A Admin
    const docAdminA = await User.create({
      name: "P6 Admin Alpha",
      email: "p6.test.admina@example.com",
      normalizedEmail: "p6.test.admina@example.com",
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
      expiresAt: new Date(Date.now() + 86400000),
    });
    adminA = { id: docAdminA._id.toString(), sessionToken: tokenAdminA, email: docAdminA.email };

    // 2. Create Committee A Volunteer Coordinator
    const docCoordA = await User.create({
      name: "P6 Coordinator Alpha",
      email: "p6.test.coorda@example.com",
      normalizedEmail: "p6.test.coorda@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenCoordA = generateRandomToken(32);
    await Session.create({
      userId: docCoordA._id,
      tokenHash: hashToken(tokenCoordA),
      expiresAt: new Date(Date.now() + 86400000),
    });
    coordinatorA = { id: docCoordA._id.toString(), sessionToken: tokenCoordA, email: docCoordA.email };

    // 3. Create Committee B Coordinator (Tenant B)
    const docCoordB = await User.create({
      name: "P6 Coordinator Beta",
      email: "p6.test.coordb@example.com",
      normalizedEmail: "p6.test.coordb@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenCoordB = generateRandomToken(32);
    await Session.create({
      userId: docCoordB._id,
      tokenHash: hashToken(tokenCoordB),
      expiresAt: new Date(Date.now() + 86400000),
    });
    coordinatorB = { id: docCoordB._id.toString(), sessionToken: tokenCoordB, email: docCoordB.email };

    // 4. Create Volunteer 1
    const docVol1 = await User.create({
      name: "P6 Volunteer One",
      email: "p6.test.vol1@example.com",
      normalizedEmail: "p6.test.vol1@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "VOLUNTEER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenVol1 = generateRandomToken(32);
    await Session.create({
      userId: docVol1._id,
      tokenHash: hashToken(tokenVol1),
      expiresAt: new Date(Date.now() + 86400000),
    });
    volunteer1 = { id: docVol1._id.toString(), sessionToken: tokenVol1, email: docVol1.email };

    // 5. Create Volunteer 2
    const docVol2 = await User.create({
      name: "P6 Volunteer Two",
      email: "p6.test.vol2@example.com",
      normalizedEmail: "p6.test.vol2@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "VOLUNTEER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenVol2 = generateRandomToken(32);
    await Session.create({
      userId: docVol2._id,
      tokenHash: hashToken(tokenVol2),
      expiresAt: new Date(Date.now() + 86400000),
    });
    volunteer2 = { id: docVol2._id.toString(), sessionToken: tokenVol2, email: docVol2.email };

    // 6. Create Regular Devotee / User
    const docUser = await User.create({
      name: "P6 Regular Devotee",
      email: "p6.test.devotee@example.com",
      normalizedEmail: "p6.test.devotee@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "DONOR",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenUser = generateRandomToken(32);
    await Session.create({
      userId: docUser._id,
      tokenHash: hashToken(tokenUser),
      expiresAt: new Date(Date.now() + 86400000),
    });
    regularUser = { id: docUser._id.toString(), sessionToken: tokenUser, email: docUser.email };

    // Create Committee A
    const docCommA = await Committee.create({
      name: "P6 Cuttack Volunteer Committee",
      slug: "p6-cuttack-volunteer-committee",
      description: "P6 testing committee A",
      festivalTypes: ["DURGA_PUJA"],
      city: "Cuttack",
      state: "Odisha",
      country: "India",
      createdBy: docAdminA._id,
      status: "ACTIVE",
    });
    committeeA = { id: docCommA._id.toString(), slug: docCommA.slug, name: docCommA.name };

    // Create Committee B
    const docCommB = await Committee.create({
      name: "P6 Bhubaneswar Volunteer Committee",
      slug: "p6-bhubaneswar-volunteer-committee",
      description: "P6 testing committee B",
      festivalTypes: ["KALI_PUJA"],
      city: "Bhubaneswar",
      state: "Odisha",
      country: "India",
      createdBy: docCoordB._id,
      status: "ACTIVE",
    });
    committeeB = { id: docCommB._id.toString(), slug: docCommB.slug, name: docCommB.name };

    // Provision Memberships in Committee A
    await CommitteeMembership.create([
      {
        userId: docAdminA._id,
        committeeId: docCommA._id,
        role: "COMMITTEE_ADMIN",
        status: "ACTIVE",
      },
      {
        userId: docCoordA._id,
        committeeId: docCommA._id,
        role: "VOLUNTEER_COORDINATOR",
        status: "ACTIVE",
      },
      {
        userId: docVol1._id,
        committeeId: docCommA._id,
        role: "VOLUNTEER",
        status: "ACTIVE",
      },
      {
        userId: docVol2._id,
        committeeId: docCommA._id,
        role: "VOLUNTEER",
        status: "ACTIVE",
      },
    ]);

    // Provision Memberships in Committee B
    await CommitteeMembership.create([
      {
        userId: docCoordB._id,
        committeeId: docCommB._id,
        role: "VOLUNTEER_COORDINATOR",
        status: "ACTIVE",
      },
    ]);
  });

  after(async () => {
    try {
      await ShiftAttendance.deleteMany({});
      await ShiftAssignment.deleteMany({});
      await Shift.deleteMany({ title: { $regex: /^P6-/i } });
      await VolunteerAssignment.deleteMany({});
      await VolunteerApplication.deleteMany({});
      await CommitteeMembership.deleteMany({
        committeeId: {
          $in: await Committee.find({
            $or: [{ name: { $regex: /^P6-/i } }, { slug: { $regex: /^p6-/i } }],
          }).distinct("_id"),
        },
      });
      await Committee.deleteMany({
        $or: [{ name: { $regex: /^P6-/i } }, { slug: { $regex: /^p6-/i } }],
      });
      await User.deleteMany({ email: { $regex: /^p6\.test/i } });
    } finally {
      await mongoose.disconnect().catch(() => {});
    }
  });

  /* ------------------------------------------------------------------ */
  /* 1. Volunteer Applications & Validations                             */
  /* ------------------------------------------------------------------ */
  describe("Volunteer Applications & Lifecycles", () => {
    it("1. allows authenticated user to submit a valid volunteer application", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteer-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${regularUser.sessionToken}`,
          },
          body: JSON.stringify({
            areasOfInterest: ["Crowd management", "Prasad distribution"],
            skills: "First aid certified and previous festival experience",
            availabilityNotes: "Available all evenings from 6 PM onwards",
          }),
        }
      );

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.data.status, "PENDING");
      assert.equal(data.data.areasOfInterest.length, 2);
      createdApplicationId = data.data.id;

      // Verify audit log
      const audit = await AuditLog.findOne({
        action: "VOLUNTEER_APPLICATION_SUBMITTED",
        "metadata.applicationId": createdApplicationId,
      });
      assert.ok(audit, "VOLUNTEER_APPLICATION_SUBMITTED must be recorded in AuditLog");
    });

    it("2. rejects duplicate active (PENDING) applications for the same user and committee", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteer-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${regularUser.sessionToken}`,
          },
          body: JSON.stringify({
            areasOfInterest: ["Cleanup"],
          }),
        }
      );

      assert.equal(res.status, 409);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.match(data.message, /already have an active pending/i);
    });

    it("3. denies unauthorized users from reviewing volunteer applications", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteer-applications/${createdApplicationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${volunteer1.sessionToken}`,
          },
          body: JSON.stringify({
            status: "APPROVED",
          }),
        }
      );

      assert.equal(res.status, 403);
      const data = await res.json();
      assert.equal(data.success, false);
    });

    it("4. strictly prevents applicants from approving their own applications", async () => {
      // Coordinator A submits their own application in Committee A
      const applyRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteer-applications`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            areasOfInterest: ["Logistics"],
          }),
        }
      );
      assert.equal(applyRes.status, 201);
      const applyData = await applyRes.json();
      const ownAppId = applyData.data.id;

      // Coordinator A attempts to self-approve
      const approveRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteer-applications/${ownAppId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            status: "APPROVED",
          }),
        }
      );

      assert.equal(approveRes.status, 403);
      const approveData = await approveRes.json();
      assert.match(approveData.message, /Applicants cannot approve or review their own/i);
    });

    it("5. allows an authorized volunteer coordinator to approve an application", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteer-applications/${createdApplicationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            status: "APPROVED",
          }),
        }
      );

      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.data.status, "APPROVED");

      // Verify regularUser now has an active VOLUNTEER membership in Committee A
      const membership = await CommitteeMembership.findOne({
        userId: regularUser.id,
        committeeId: committeeA.id,
        status: "ACTIVE",
      });
      assert.ok(membership, "Approved volunteer must have active membership");
      assert.equal(membership.role, "VOLUNTEER");

      // Verify audit log
      const audit = await AuditLog.findOne({
        action: "VOLUNTEER_APPLICATION_APPROVED",
        "metadata.applicationId": createdApplicationId,
      });
      assert.ok(audit, "VOLUNTEER_APPLICATION_APPROVED must be logged in AuditLog");
    });

    it("6. denies cross-committee volunteer management (Tenant Isolation)", async () => {
      // Coordinator B attempts to list or update applications for Committee A
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteer-applications`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${coordinatorB.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const data = await res.json();
      // Since coordinatorB is not a coordinator of Committee A, they only see their own (empty) applications
      assert.equal(data.data.applications.length, 0);

      // Coordinator B attempts to assign volunteer in Committee A
      const assignRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteers/assignments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorB.sessionToken}`,
          },
          body: JSON.stringify({
            userId: volunteer1.id,
            assignedResponsibility: "Crowd management",
          }),
        }
      );
      assert.equal(assignRes.status, 403);
    });
  });

  /* ------------------------------------------------------------------ */
  /* 2. Shifts & Scheduling Validations                                  */
  /* ------------------------------------------------------------------ */
});
