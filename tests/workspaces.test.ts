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
  describe("Workspace Creation & Administrator Provisioning", () => {
    it("verified active user creates workspace and receives COMMITTEE_ADMIN role", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
        body: JSON.stringify({
          name: "Test Durga Puja Committee A",
          description: "Premier community puja in Cuttack",
          festivalTypes: ["DURGA_PUJA", "KALI_PUJA"],
          city: "Cuttack",
          state: "Odisha",
          country: "India",
          contactEmail: "contact@comm-a.org",
          contactPhone: "+91 98765 00001",
        }),
      });

      assert.equal(res.status, 201);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.equal(body.data.workspace.role, "COMMITTEE_ADMIN");
      assert.equal(body.data.workspace.committee.name, "Test Durga Puja Committee A");

      committeeA = {
        id: body.data.workspace.committee.id,
        slug: body.data.workspace.committee.slug,
      };

      // Check DB: creator's globalRole remains USER (not elevated to SUPER_ADMIN)
      const creatorDoc = await User.findById(userA.id);
      assert.equal(creatorDoc?.globalRole, "USER");

      // Check DB: active membership exists
      const membership = await CommitteeMembership.findOne({
        userId: userA.id,
        committeeId: committeeA.id,
      });
      assert.ok(membership);
      assert.equal(membership.role, "COMMITTEE_ADMIN");
      assert.equal(membership.status, "ACTIVE");

      // Check DB: audit log created
      const audit = await AuditLog.findOne({
        committeeId: committeeA.id,
        action: "WORKSPACE_CREATED",
      });
      assert.ok(audit);
      assert.equal(audit.userId.toString(), userA.id);
    });

    it("User B creates their own independent workspace (Committee B)", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${userB.sessionToken}`,
        },
        body: JSON.stringify({
          name: "Test Ganesh Puja Committee B",
          description: "Cultural ganesh mandal in Pune",
          festivalTypes: ["GANESH_PUJA"],
          city: "Pune",
          state: "Maharashtra",
          country: "India",
        }),
      });

      assert.equal(res.status, 201);
      const body = await res.json();
      committeeB = {
        id: body.data.workspace.committee.id,
        slug: body.data.workspace.committee.slug,
      };

      const membershipB = await CommitteeMembership.findOne({
        userId: userB.id,
        committeeId: committeeB.id,
      });
      assert.ok(membershipB);
      assert.equal(membershipB.role, "COMMITTEE_ADMIN");
    });

    it("unauthenticated request cannot create workspace (401)", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Unauthorized Committee",
          festivalTypes: ["DURGA_PUJA"],
          city: "Kolkata",
          state: "West Bengal",
        }),
      });
      assert.equal(res.status, 401);
    });

    it("unverified user cannot create workspace (403)", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${unverifiedUser.sessionToken}`,
        },
        body: JSON.stringify({
          name: "Unverified Committee",
          festivalTypes: ["DURGA_PUJA"],
          city: "Kolkata",
          state: "West Bengal",
        }),
      });
      assert.equal(res.status, 403);
    });

    it("suspended user cannot create workspace (rejected with 401 or 403)", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${suspendedUser.sessionToken}`,
        },
        body: JSON.stringify({
          name: "Suspended Committee",
          festivalTypes: ["DURGA_PUJA"],
          city: "Kolkata",
          state: "West Bengal",
        }),
      });
      assert.ok(
        res.status === 401 || res.status === 403,
        `Suspended user must be rejected (got ${res.status})`
      );
    });

    it("rejects invalid workspace data missing required fields", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
        body: JSON.stringify({
          name: "X", // too short
          festivalTypes: [], // empty
        }),
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.ok(body.errors);
    });

    it("rejects custom festival without customFestivalName", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
        body: JSON.stringify({
          name: "Custom Festival Without Name",
          festivalTypes: ["CUSTOM"],
          city: "Ranchi",
          state: "Jharkhand",
        }),
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.ok(body.errors?.customFestivalName);
    });

    it("client cannot set arbitrary createdBy or globalRole in body", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
        body: JSON.stringify({
          name: "Privilege Escalation Test Committee",
          festivalTypes: ["DURGA_PUJA"],
          city: "Bhubaneswar",
          state: "Odisha",
          createdBy: "650000000000000000000999", // Attempted spoof
          globalRole: "SUPER_ADMIN",             // Attempted elevation
        }),
      });
      assert.equal(res.status, 201);
      const body = await res.json();

      // Ensure createdBy is strictly bound to userA
      const commDoc = await Committee.findById(body.data.workspace.committee.id);
      assert.equal(commDoc?.createdBy.toString(), userA.id);

      // Ensure userA globalRole was not elevated
      const userDoc = await User.findById(userA.id);
      assert.equal(userDoc?.globalRole, "USER");
    });
  });

  // -------------------------------------------------------------
  // 3. Workspace Listing & Membership Scoping
  // -------------------------------------------------------------
  describe("Workspace Listing & Membership Scoping", () => {
    it("User A only sees Committee A in workspace list", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        headers: {
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      const ids = body.data.workspaces.map((w: { committee: { id: string } }) => w.committee.id);

      assert.ok(ids.includes(committeeA.id), "User A must see Committee A");
      assert.ok(!ids.includes(committeeB.id), "User A must NOT see Committee B");
    });

    it("User B only sees Committee B in workspace list", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        headers: {
          Cookie: `pujasphere_session=${userB.sessionToken}`,
        },
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      const ids = body.data.workspaces.map((w: { committee: { id: string } }) => w.committee.id);

      assert.ok(ids.includes(committeeB.id), "User B must see Committee B");
      assert.ok(!ids.includes(committeeA.id), "User B must NOT see Committee A");
    });

    it("User who belongs to multiple committees sees both", async () => {
      // Add User A as a regular COMMITTEE_MEMBER to Committee B
      await CommitteeMembership.create({
        userId: userA.id,
        committeeId: committeeB.id,
        role: "COMMITTEE_MEMBER",
        status: "ACTIVE",
      });

      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        headers: {
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      const ids = body.data.workspaces.map((w: { committee: { id: string } }) => w.committee.id);

      assert.ok(ids.includes(committeeA.id));
      assert.ok(ids.includes(committeeB.id));

      // Verify distinct roles: Admin in Comm A, Member in Comm B
      const roleInA = body.data.workspaces.find((w: { committee: { id: string } }) => w.committee.id === committeeA.id)?.role;
      const roleInB = body.data.workspaces.find((w: { committee: { id: string } }) => w.committee.id === committeeB.id)?.role;
      assert.equal(roleInA, "COMMITTEE_ADMIN");
      assert.equal(roleInB, "COMMITTEE_MEMBER");
    });

    it("Revoking membership removes workspace from listing and denies access", async () => {
      // Revoke User A's membership in Committee B
      await CommitteeMembership.updateOne(
        { userId: userA.id, committeeId: committeeB.id },
        { $set: { status: "REVOKED" } }
      );

      const res = await testFetch(`${BASE_URL}/api/workspaces`, {
        headers: {
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      const ids = body.data.workspaces.map((w: { committee: { id: string } }) => w.committee.id);
      assert.ok(!ids.includes(committeeB.id), "Revoked membership must not appear in listing");

      // Direct access to Committee B by User A must now be rejected
      const accessRes = await testFetch(`${BASE_URL}/api/workspaces/${committeeB.slug}`, {
        headers: {
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
      });
      assert.equal(accessRes.status, 403);
    });

    it("compound index prevents duplicate membership for same user & committee", async () => {
      await assert.rejects(
        async () => {
          await CommitteeMembership.create({
            userId: userA.id,
            committeeId: committeeA.id,
            role: "VOLUNTEER",
            status: "ACTIVE",
          });
        },
        /duplicate key|E11000/i
      );
    });
  });

  // -------------------------------------------------------------
  // 4. Strict Tenant Isolation
  // -------------------------------------------------------------
  describe("Strict Tenant Data Isolation", () => {
    it("User B cannot access Committee A workspace overview by slug (403)", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}`, {
        headers: {
          Cookie: `pujasphere_session=${userB.sessionToken}`,
        },
      });
      assert.equal(res.status, 403);
    });

    it("User A cannot access Committee B workspace overview by slug (403)", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeB.slug}`, {
        headers: {
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
      });
      assert.equal(res.status, 403);
    });

    it("User B cannot update Committee A settings (403)", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${userB.sessionToken}`,
        },
        body: JSON.stringify({
          description: "Malicious update attempt by User B",
        }),
      });

      assert.equal(res.status, 403);

      // Verify Committee A description was NOT altered
      const commDoc = await Committee.findById(committeeA.id);
      assert.notEqual(commDoc?.description, "Malicious update attempt by User B");
    });

    it("Accessing non-existent committee slug returns 404", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces/non-existent-committee-slug`, {
        headers: {
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
      });
      assert.equal(res.status, 404);
    });
  });

  // -------------------------------------------------------------
  // 5. Workspace Settings Management
  // -------------------------------------------------------------
  describe("Workspace Settings Management", () => {
    it("COMMITTEE_ADMIN can update permitted settings", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
        body: JSON.stringify({
          description: "Updated description for Committee A",
          address: "New Pandal Ground, Ring Road",
          contactPhone: "+91 99999 88888",
        }),
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.equal(body.data.workspace.committee.description, "Updated description for Committee A");
      assert.equal(body.data.workspace.committee.address, "New Pandal Ground, Ring Road");

      // Verify audit log entry
      const audit = await AuditLog.findOne({
        committeeId: committeeA.id,
        action: "WORKSPACE_SETTINGS_UPDATED",
      });
      assert.ok(audit);
    });

    it("Regular COMMITTEE_MEMBER cannot update settings (403)", async () => {
      // Create user C as ordinary COMMITTEE_MEMBER in Committee A
      const passwordHash = await hashPassword("StrongPassword123!");
      const docC = await User.create({
        name: "User Charlie",
        email: "workspace.test.c@example.com",
        normalizedEmail: "workspace.test.c@example.com",
        passwordHash,
        globalRole: "USER",
        registrationCategory: "COMMITTEE_MEMBER",
        accountStatus: "ACTIVE",
        emailVerifiedAt: new Date(),
      });
      const tokenC = generateRandomToken(32);
      await Session.create({
        userId: docC._id,
        tokenHash: hashToken(tokenC),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      await CommitteeMembership.create({
        userId: docC._id,
        committeeId: committeeA.id,
        role: "COMMITTEE_MEMBER",
        status: "ACTIVE",
      });

      const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${tokenC}`,
        },
        body: JSON.stringify({
          description: "Unauthorized attempt by Member",
        }),
      });

      assert.equal(res.status, 403);
    });

    it("attempts to modify createdBy, slug or status in settings PATCH are ignored", async () => {
      const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${userA.sessionToken}`,
        },
        body: JSON.stringify({
          description: "Safe description update",
          createdBy: "650000000000000000000777", // Should be ignored
          slug: "tampered-slug",                  // Should be ignored
          status: "SUSPENDED",                     // Should be ignored
        }),
      });

      assert.equal(res.status, 200);

      const commDoc = await Committee.findById(committeeA.id);
      assert.equal(commDoc?.slug, committeeA.slug, "Slug must remain unchanged");
      assert.equal(commDoc?.createdBy.toString(), userA.id, "Owner must remain unchanged");
      assert.equal(commDoc?.status, "ACTIVE", "Status must remain unchanged");
    });
  });

  after(async () => {
    try {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(MONGODB_URI);
      }
      await Committee.deleteMany({ name: { $regex: /^(Test|Isolated|Audit|Collision)/i } });
      await CommitteeMembership.deleteMany({});
      await AuditLog.deleteMany({});
      const testUsers = await User.find({ email: { $regex: /^workspace\.test/i } }, { _id: 1 });
      const userIds = testUsers.map((u) => u._id);
      await Session.deleteMany({ userId: { $in: userIds } });
      await User.deleteMany({ email: { $regex: /^workspace\.test/i } });
    } catch {
      // Ignored during teardown
    } finally {
      await mongoose.disconnect().catch(() => {});
    }
  });
});
