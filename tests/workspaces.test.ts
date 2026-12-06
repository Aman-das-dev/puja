import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User } from "../src/models/User.ts";
import { Session } from "../src/models/Session.ts";
import { Committee } from "../src/models/Committee.ts";
import { CommitteeMembership } from "../src/models/CommitteeMembership.ts";
import { AuditLog } from "../src/models/AuditLog.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";
import { hashPassword } from "../src/lib/auth/password.ts";
import { generateUniqueCommitteeSlug, slugify } from "../src/lib/workspace/slug.ts";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/pujasphere";

let ipCounter = 500;
function testFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", `10.50.0.${ipCounter++}`);
  }
  return fetch(url, { ...options, headers });
}

describe("Phase 3: Multi-Committee Workspaces & Tenant Isolation", () => {
  let userA: { id: string; sessionToken: string; email: string };
  let userB: { id: string; sessionToken: string; email: string };
  let unverifiedUser: { id: string; sessionToken: string; email: string };
  let suspendedUser: { id: string; sessionToken: string; email: string };

  let committeeA: { id: string; slug: string };
  let committeeB: { id: string; slug: string };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGODB_URI);
    }

    // Clean up test collections
    await Committee.deleteMany({ name: { $regex: /^(Test|Isolated|Audit|Collision)/i } });
    await CommitteeMembership.deleteMany({});
    await AuditLog.deleteMany({});
    await User.deleteMany({ email: { $regex: /^workspace\.test/i } });

    const passwordHash = await hashPassword("StrongPassword123!");

    // 1. Create User A (Active, Verified)
    const docA = await User.create({
      name: "User Alpha",
      email: "workspace.test.a@example.com",
      normalizedEmail: "workspace.test.a@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenA = generateRandomToken(32);
    await Session.create({
      userId: docA._id,
      tokenHash: hashToken(tokenA),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    userA = { id: docA._id.toString(), sessionToken: tokenA, email: docA.email };

    // 2. Create User B (Active, Verified)
    const docB = await User.create({
      name: "User Beta",
      email: "workspace.test.b@example.com",
      normalizedEmail: "workspace.test.b@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "VOLUNTEER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenB = generateRandomToken(32);
    await Session.create({
      userId: docB._id,
      tokenHash: hashToken(tokenB),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    userB = { id: docB._id.toString(), sessionToken: tokenB, email: docB.email };

    // 3. Create Unverified User
    const docUnv = await User.create({
      name: "User Unverified",
      email: "workspace.test.unv@example.com",
      normalizedEmail: "workspace.test.unv@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "DONOR",
      accountStatus: "PENDING_EMAIL_VERIFICATION",
      emailVerifiedAt: null,
    });
    const tokenUnv = generateRandomToken(32);
    await Session.create({
      userId: docUnv._id,
      tokenHash: hashToken(tokenUnv),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    unverifiedUser = { id: docUnv._id.toString(), sessionToken: tokenUnv, email: docUnv.email };

    // 4. Create Suspended User
    const docSusp = await User.create({
      name: "User Suspended",
      email: "workspace.test.susp@example.com",
      normalizedEmail: "workspace.test.susp@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "SUSPENDED",
      emailVerifiedAt: new Date(),
    });
    const tokenSusp = generateRandomToken(32);
    await Session.create({
      userId: docSusp._id,
      tokenHash: hashToken(tokenSusp),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });
    suspendedUser = { id: docSusp._id.toString(), sessionToken: tokenSusp, email: docSusp.email };
  });

  after(async () => {
    await Committee.deleteMany({ name: { $regex: /^(Test|Isolated|Audit|Collision)/i } });
    await CommitteeMembership.deleteMany({});
    await AuditLog.deleteMany({});
    await User.deleteMany({ email: { $regex: /^workspace\.test/i } });
    await Session.deleteMany({});
    await mongoose.disconnect();
  });

  // -------------------------------------------------------------
  // 1. Slug Generator Unit Tests
  // -------------------------------------------------------------
  describe("Slug Utility & Collision Handling", () => {
    it("converts names to clean URL-safe slugs", () => {
      assert.equal(slugify("Cuttack Durga Puja 2026"), "cuttack-durga-puja-2026");
      assert.equal(slugify("Bhubaneswar & Puri Rath Yatra!"), "bhubaneswar-puri-rath-yatra");
    });

    it("handles collisions safely by appending unique numeric or alphanumeric suffix", async () => {
      const slug1 = await generateUniqueCommitteeSlug("Collision Test Committee");
      // Persist temporary committee with slug1
      await Committee.create({
        name: "Collision Test Committee",
        slug: slug1,
        festivalTypes: ["DURGA_PUJA"],
        city: "Cuttack",
        state: "Odisha",
        country: "India",
        createdBy: userA.id,
      });

      const slug2 = await generateUniqueCommitteeSlug("Collision Test Committee");
      assert.notEqual(slug1, slug2);
      assert.ok(slug2.startsWith(slug1));
    });
  });

  // -------------------------------------------------------------
  // 2. Workspace Creation Workflow
  // -------------------------------------------------------------
});
