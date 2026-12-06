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
});
