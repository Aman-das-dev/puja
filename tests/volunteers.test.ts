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
  describe("Shifts & Scheduling", () => {
    it("7. rejects shifts with invalid dates where end time is earlier than start time", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P6-Invalid Date Shift",
            responsibility: "Crowd management",
            description: "Shift with backward dates",
            startDate: "2026-10-20T18:00:00.000Z",
            endDate: "2026-10-20T15:00:00.000Z", // 3 hours before start
            venue: "Main Pandal Gate",
            requiredVolunteers: 2,
          }),
        }
      );

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.ok(data.errors?.endDate, "Must provide validation error on endDate");
    });

    it("8. allows coordinator to create a valid shift in their committee", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P6-Maha Saptami Crowd Management",
            responsibility: "Crowd management",
            description: "Evening queue management and crowd flow coordination",
            startDate: "2026-10-18T16:00:00.000Z",
            endDate: "2026-10-18T20:00:00.000Z",
            venue: "Pandal East Gate Corridor",
            requiredVolunteers: 2, // Capacity = 2
          }),
        }
      );

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.data.title, "P6-Maha Saptami Crowd Management");
      assert.equal(data.data.status, "OPEN");
      assert.equal(data.data.requiredVolunteers, 2);
      createdShiftId = data.data.id;

      // Check audit log
      const audit = await AuditLog.findOne({
        action: "SHIFT_CREATED",
        "metadata.shiftId": createdShiftId,
      });
      assert.ok(audit, "SHIFT_CREATED must be recorded in AuditLog");
    });

    it("9. allows coordinator to assign an approved volunteer to a shift", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}/assignments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: volunteer1.id,
          }),
        }
      );

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.data.volunteerId, volunteer1.id);
      createdAssignmentId = data.data.id;

      // Verify Shift updated
      const updatedShift = await Shift.findById(createdShiftId);
      assert.equal(updatedShift?.assignedVolunteerIds.length, 1);
      assert.equal(updatedShift?.status, "OPEN");

      // Verify Audit Log
      const audit = await AuditLog.findOne({
        action: "VOLUNTEER_ASSIGNED",
        "metadata.shiftId": createdShiftId,
        "metadata.volunteerId": volunteer1.id,
      });
      assert.ok(audit, "VOLUNTEER_ASSIGNED must be logged in AuditLog");
    });

    it("10. rejects duplicate assignment of the same volunteer to the same shift", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}/assignments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: volunteer1.id,
          }),
        }
      );

      assert.equal(res.status, 409);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.match(data.message, /already assigned to this shift/i);
    });

    it("11. rejects assignment when shift capacity has been reached", async () => {
      // Assign Volunteer 2 to fill the 2nd spot (Capacity = 2)
      const res1 = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}/assignments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: volunteer2.id,
          }),
        }
      );
      assert.equal(res1.status, 201);

      // Verify shift status is now FILLED
      const filledShift = await Shift.findById(createdShiftId);
      assert.equal(filledShift?.status, "FILLED");
      assert.equal(filledShift?.assignedVolunteerIds.length, 2);

      // Attempt to assign 3rd volunteer (regularUser) beyond capacity
      const resOver = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}/assignments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: regularUser.id,
          }),
        }
      );

      assert.equal(resOver.status, 400);
      const dataOver = await resOver.json();
      assert.match(dataOver.message, /full volunteer capacity/i);
    });

    it("12. prevents concurrent overbooking of a shift (concurrency safety)", async () => {
      // Create a shift with capacity = 1
      const shiftDoc = await Shift.create({
        committeeId: committeeA.id,
        title: "P6-Single Spot Concurrent Test",
        responsibility: "Registration desk",
        description: "Only one spot available",
        startDate: new Date("2026-10-19T10:00:00.000Z"),
        endDate: new Date("2026-10-19T14:00:00.000Z"),
        venue: "Front Desk",
        requiredVolunteers: 1,
        assignedVolunteerIds: [],
        status: "OPEN",
        createdBy: coordinatorA.id,
      });

      // Fire 2 concurrent assignment requests for 2 different volunteers
      const [resA, resB] = await Promise.all([
        testFetch(
          `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${shiftDoc._id}/assignments`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
            },
            body: JSON.stringify({ volunteerId: volunteer1.id }),
          }
        ),
        testFetch(
          `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${shiftDoc._id}/assignments`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
            },
            body: JSON.stringify({ volunteerId: volunteer2.id }),
          }
        ),
      ]);

      const statuses = [resA.status, resB.status];
      // Exactly one should succeed with 201, the other must be rejected (400 or 409)
      assert.ok(
        statuses.includes(201),
        "At least one concurrent assignment must succeed"
      );
      assert.ok(
        statuses.includes(400) || statuses.includes(409),
        "The concurrent overbooking request must be rejected"
      );

      const finalShift = await Shift.findById(shiftDoc._id);
      assert.equal(finalShift?.assignedVolunteerIds.length, 1);
    });

    it("13. detects and prevents overlapping shift assignments for the same volunteer", async () => {
      // volunteer1 is already scheduled for 2026-10-18T16:00:00Z to 20:00:00Z (Shift 1)
      // Create Shift 2 with overlapping time: 2026-10-18T18:00:00Z to 22:00:00Z
      const shift2 = await Shift.create({
        committeeId: committeeA.id,
        title: "P6-Overlapping Evening Shift",
        responsibility: "Prasad distribution",
        description: "Overlaps with crowd shift",
        startDate: new Date("2026-10-18T18:00:00.000Z"),
        endDate: new Date("2026-10-18T22:00:00.000Z"),
        venue: "Kitchen / Dining Pandal",
        requiredVolunteers: 2,
        assignedVolunteerIds: [],
        status: "OPEN",
        createdBy: coordinatorA.id,
      });

      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${shift2._id}/assignments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: volunteer1.id,
          }),
        }
      );

      assert.equal(res.status, 409);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.match(data.message, /Scheduling conflict: Volunteer is already assigned/i);
    });
  });

  /* ------------------------------------------------------------------ */
  /* 3. Shift Attendance Tracking                                       */
  /* ------------------------------------------------------------------ */
  describe("Shift Attendance Tracking", () => {
    let attendanceRecordId = "";

    it("14. prevents volunteers from recording or modifying their own attendance", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}/attendance`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${volunteer1.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: volunteer1.id,
            attendanceStatus: "PRESENT",
          }),
        }
      );

      assert.equal(res.status, 403);
      const data = await res.json();
      assert.equal(data.success, false);
    });

    it("15. allows coordinator to record attendance with valid check-in and check-out", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}/attendance`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: volunteer1.id,
            attendanceStatus: "PRESENT",
            checkInTime: "2026-10-18T16:05:00.000Z",
            checkOutTime: "2026-10-18T20:10:00.000Z",
            notes: "Arrived on time and managed east gate crowd smoothly",
          }),
        }
      );

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.data.attendanceStatus, "PRESENT");
      attendanceRecordId = data.data.id;

      // Verify audit log
      const audit = await AuditLog.findOne({
        action: "ATTENDANCE_RECORDED",
        "metadata.shiftId": createdShiftId,
        "metadata.volunteerId": volunteer1.id,
      });
      assert.ok(audit, "ATTENDANCE_RECORDED must be logged in AuditLog");
    });

    it("16. rejects duplicate attendance records for the same shift and volunteer", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}/attendance`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: volunteer1.id,
            attendanceStatus: "LATE",
          }),
        }
      );

      assert.equal(res.status, 409);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.match(data.message, /already exists/i);
    });

    it("17. rejects check-out time earlier than check-in time", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}/attendance`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
          body: JSON.stringify({
            volunteerId: volunteer2.id,
            attendanceStatus: "PRESENT",
            checkInTime: "2026-10-18T18:00:00.000Z",
            checkOutTime: "2026-10-18T17:00:00.000Z", // 1 hour earlier
          }),
        }
      );

      assert.equal(res.status, 400);
      const data = await res.json();
      assert.equal(data.success, false);
      assert.ok(data.errors?.checkOutTime, "Validation error must flag checkOutTime");
    });

    it("18. preserves cancelled shifts and historical audit records", async () => {
      // Coordinator deletes/cancels shift
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/shifts/${createdShiftId}`,
        {
          method: "DELETE",
          headers: {
            Cookie: `pujasphere_session=${coordinatorA.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);

      // Verify shift document still exists in MongoDB with status = CANCELLED
      const preservedShift = await Shift.findById(createdShiftId);
      assert.ok(preservedShift, "Shift must not be permanently deleted");
      assert.equal(preservedShift.status, "CANCELLED");

      // Verify SHIFT_CANCELLED audit log
      const audit = await AuditLog.findOne({
        action: "SHIFT_CANCELLED",
        "metadata.shiftId": createdShiftId,
      });
      assert.ok(audit, "SHIFT_CANCELLED must be recorded in AuditLog");
    });
  });
});
