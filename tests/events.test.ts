import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User } from "../src/models/User.ts";
import { Session } from "../src/models/Session.ts";
import { Committee } from "../src/models/Committee.ts";
import { CommitteeMembership } from "../src/models/CommitteeMembership.ts";
import { Event } from "../src/models/Event.ts";
import { AuditLog } from "../src/models/AuditLog.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";
import { hashPassword } from "../src/lib/auth/password.ts";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/pujasphere";

let ipCounter = 800;
function testFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", `10.80.0.${ipCounter++}`);
  }
  return fetch(url, { ...options, headers });
}

describe("Phase 5: Puja & Event Management System", () => {
  let adminA: { id: string; sessionToken: string; email: string };
  let adminB: { id: string; sessionToken: string; email: string };
  let memberA: { id: string; sessionToken: string; email: string };
  let nonMember: { id: string; sessionToken: string; email: string };

  let committeeA: { id: string; slug: string; name: string };
  let committeeB: { id: string; slug: string; name: string };

  let createdEventId: string = "";
  let createdEventSlug: string = "";
  let privateEventSlug: string = "";
  let draftEventSlug: string = "";

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGODB_URI);
    }

    // Clean up previous test artifacts
    await Event.deleteMany({ title: { $regex: /^P5-/i } });
    await Committee.deleteMany({ name: { $regex: /^P5-/i } });
    await CommitteeMembership.deleteMany({
      committeeId: { $in: await Committee.find({ name: { $regex: /^P5-/i } }).distinct("_id") },
    });
    await User.deleteMany({ email: { $regex: /^p5\.test/i } });

    const passwordHash = await hashPassword("StrongPassword123!");

    // 1. Create Admin User A
    const docAdminA = await User.create({
      name: "Admin Alpha",
      email: "p5.test.admina@example.com",
      normalizedEmail: "p5.test.admina@example.com",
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

    // 2. Create Admin User B (Other committee)
    const docAdminB = await User.create({
      name: "Admin Beta",
      email: "p5.test.adminb@example.com",
      normalizedEmail: "p5.test.adminb@example.com",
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
      expiresAt: new Date(Date.now() + 86400000),
    });
    adminB = { id: docAdminB._id.toString(), sessionToken: tokenAdminB, email: docAdminB.email };

    // 3. Create Member A (regular member in Committee A)
    const docMemberA = await User.create({
      name: "Member Alpha",
      email: "p5.test.membera@example.com",
      normalizedEmail: "p5.test.membera@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "COMMITTEE_MEMBER",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenMemberA = generateRandomToken(32);
    await Session.create({
      userId: docMemberA._id,
      tokenHash: hashToken(tokenMemberA),
      expiresAt: new Date(Date.now() + 86400000),
    });
    memberA = { id: docMemberA._id.toString(), sessionToken: tokenMemberA, email: docMemberA.email };

    // 4. Create Non-Member User
    const docNonMember = await User.create({
      name: "Ordinary Devotee",
      email: "p5.test.nonmember@example.com",
      normalizedEmail: "p5.test.nonmember@example.com",
      passwordHash,
      globalRole: "USER",
      registrationCategory: "DONOR",
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
    });
    const tokenNonMember = generateRandomToken(32);
    await Session.create({
      userId: docNonMember._id,
      tokenHash: hashToken(tokenNonMember),
      expiresAt: new Date(Date.now() + 86400000),
    });
    nonMember = { id: docNonMember._id.toString(), sessionToken: tokenNonMember, email: docNonMember.email };

    // 5. Create Committee A
    const cA = await Committee.create({
      name: "P5-Alpha Durga Puja Samiti",
      slug: "p5-alpha-durga-puja",
      festivalTypes: ["DURGA_PUJA"],
      city: "Kolkata",
      state: "West Bengal",
      country: "India",
      createdBy: docAdminA._id,
      status: "ACTIVE",
    });
    committeeA = { id: cA._id.toString(), slug: cA.slug, name: cA.name };

    // 6. Create Committee B
    const cB = await Committee.create({
      name: "P5-Beta Kali Puja Association",
      slug: "p5-beta-kali-puja",
      festivalTypes: ["KALI_PUJA"],
      city: "Howrah",
      state: "West Bengal",
      country: "India",
      createdBy: docAdminB._id,
      status: "ACTIVE",
    });
    committeeB = { id: cB._id.toString(), slug: cB.slug, name: cB.name };

    // 7. Assign Memberships
    await CommitteeMembership.create({
      userId: docAdminA._id,
      committeeId: cA._id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
      joinedAt: new Date(),
    });

    await CommitteeMembership.create({
      userId: docMemberA._id,
      committeeId: cA._id,
      role: "COMMITTEE_MEMBER",
      status: "ACTIVE",
      joinedAt: new Date(),
    });

    await CommitteeMembership.create({
      userId: docAdminB._id,
      committeeId: cB._id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
      joinedAt: new Date(),
    });
  });

  after(async () => {
    try {
      await Event.deleteMany({ title: { $regex: /^P5-/i } });
      await Committee.deleteMany({ name: { $regex: /^P5-/i } });
      await CommitteeMembership.deleteMany({
        userId: {
          $in: [
            new mongoose.Types.ObjectId(adminA.id),
            new mongoose.Types.ObjectId(adminB.id),
            new mongoose.Types.ObjectId(memberA.id),
          ],
        },
      });
      await Session.deleteMany({
        userId: {
          $in: [
            new mongoose.Types.ObjectId(adminA.id),
            new mongoose.Types.ObjectId(adminB.id),
            new mongoose.Types.ObjectId(memberA.id),
            new mongoose.Types.ObjectId(nonMember.id),
          ],
        },
      });
      await User.deleteMany({ email: { $regex: /^p5\.test/i } });
    } finally {
      await mongoose.disconnect().catch(() => {});
    }
  });

  describe("1. Event Creation & Authorization", () => {
    it("allows an authorized committee admin to create an event with audit log", async () => {
      const now = new Date();
      const start = new Date(now.getTime() + 86400000).toISOString();
      const end = new Date(now.getTime() + 90000000).toISOString();

      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Maha Ashtami Pushpanjali",
            description: "Sacred Ashtami Pushpanjali offerings and Vedic mantras for all community devotees.",
            eventType: "PUJA_CEREMONY",
            festivalType: "DURGA_PUJA",
            startDate: start,
            endDate: end,
            timeZone: "Asia/Kolkata",
            venueName: "Alpha Main Pandal",
            venueAddress: "10 Temple Street, Kolkata 700029",
            visibility: "PUBLIC",
            status: "PUBLISHED",
          }),
        }
      );

      assert.equal(res.status, 201);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(json.data.event.id);
      assert.equal(json.data.event.title, "P5-Maha Ashtami Pushpanjali");
      assert.equal(json.data.event.committeeId, committeeA.id);
      assert.equal(json.data.event.status, "PUBLISHED");
      assert.equal(json.data.event.visibility, "PUBLIC");

      createdEventId = json.data.event.id;
      createdEventSlug = json.data.event.slug;

      // Verify AuditLog record
      const audit = await AuditLog.findOne({
        action: "EVENT_CREATED",
        committeeId: new mongoose.Types.ObjectId(committeeA.id),
        "metadata.eventId": createdEventId,
      });
      assert.ok(audit, "Expected EVENT_CREATED audit log entry");
      assert.equal(audit.userId.toString(), adminA.id);
    });

    it("prevents an unauthorized regular committee member from creating an event", async () => {
      const now = new Date();
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${memberA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Unauthorized Member Event",
            description: "Attempted ceremony creation by regular committee member.",
            eventType: "CULTURAL_PROGRAM",
            festivalType: "DURGA_PUJA",
            startDate: new Date(now.getTime() + 86400000).toISOString(),
            endDate: new Date(now.getTime() + 90000000).toISOString(),
            venueName: "Community Hall",
            venueAddress: "10 Temple Street",
          }),
        }
      );

      assert.equal(res.status, 403);
      const json = await res.json();
      assert.equal(json.success, false);
      assert.ok(json.message.includes("Only committee administrators"));
    });

    it("prevents an unauthorized non-member from creating an event", async () => {
      const now = new Date();
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${nonMember.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Unauthorized Non-Member Event",
            description: "Attempted ceremony creation by a non-member.",
            eventType: "CULTURAL_PROGRAM",
            festivalType: "DURGA_PUJA",
            startDate: new Date(now.getTime() + 86400000).toISOString(),
            endDate: new Date(now.getTime() + 90000000).toISOString(),
            venueName: "Pandal",
            venueAddress: "10 Temple Street",
          }),
        }
      );

      assert.equal(res.status, 403);
    });

    it("prevents unauthenticated event creation", async () => {
      const now = new Date();
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: "P5-Unauthenticated Event",
            description: "Attempted unauthenticated event creation.",
            eventType: "PUJA_CEREMONY",
            festivalType: "DURGA_PUJA",
            startDate: new Date(now.getTime() + 86400000).toISOString(),
            endDate: new Date(now.getTime() + 90000000).toISOString(),
            venueName: "Pandal",
            venueAddress: "10 Temple Street",
          }),
        }
      );

      assert.equal(res.status, 401);
    });
  });

  describe("2. Event Mutation & Cross-Committee Isolation", () => {
    it("allows committee admin to edit events in their own committee", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events/${createdEventId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Maha Ashtami Pushpanjali & Sandhi Puja",
            venueName: "Alpha Main Pandal & Courtyard",
          }),
        }
      );

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.equal(
        json.data.event.title,
        "P5-Maha Ashtami Pushpanjali & Sandhi Puja"
      );
      assert.equal(
        json.data.event.venueName,
        "Alpha Main Pandal & Courtyard"
      );

      // Verify AuditLog for update
      const audit = await AuditLog.findOne({
        action: "EVENT_UPDATED",
        committeeId: new mongoose.Types.ObjectId(committeeA.id),
        "metadata.eventId": createdEventId,
      });
      assert.ok(audit, "Expected EVENT_UPDATED audit record");
    });

    it("prevents committee admin of another committee from editing this event (direct workspace access)", async () => {
      // Admin B tries to edit Admin A's event inside workspace A
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events/${createdEventId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminB.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Malicious Hijack Attempt",
          }),
        }
      );

      assert.equal(res.status, 403);
    });

    it("prevents cross-committee tenant access (Admin B accessing Event A via Workspace B)", async () => {
      // Admin B tries to target Event A using workspace B path
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeB.slug}/events/${createdEventId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminB.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Cross-Tenant Tamper Attempt",
          }),
        }
      );

      assert.equal(res.status, 404);
      const json = await res.json();
      assert.equal(json.success, false);
      assert.ok(json.message.includes("not found in this committee"));
    });
  });

  describe("3. Visibility & Public Endpoint Controls", () => {
    before(async () => {
      const now = new Date();
      // Create a DRAFT event in Committee A
      const draftRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Confidential Planning Meeting",
            description: "Internal discussion for budget allocation and priest coordination.",
            eventType: "COMMUNITY_MEETING",
            festivalType: "DURGA_PUJA",
            startDate: new Date(now.getTime() + 100000000).toISOString(),
            endDate: new Date(now.getTime() + 105000000).toISOString(),
            venueName: "Internal Committee Room",
            venueAddress: "10 Temple Street",
            visibility: "PUBLIC",
            status: "DRAFT",
          }),
        }
      );
      const draftJson = await draftRes.json();
      draftEventSlug = draftJson.data.event.slug;

      // Create a COMMITTEE_ONLY published event in Committee A
      const privRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Members Only Sandhya Aarti",
            description: "Exclusive evening aarti ceremony reserved for registered committee members.",
            eventType: "PUJA_CEREMONY",
            festivalType: "DURGA_PUJA",
            startDate: new Date(now.getTime() + 120000000).toISOString(),
            endDate: new Date(now.getTime() + 125000000).toISOString(),
            venueName: "Inner Sanctum",
            venueAddress: "10 Temple Street",
            visibility: "COMMITTEE_ONLY",
            status: "PUBLISHED",
          }),
        }
      );
      const privJson = await privRes.json();
      privateEventSlug = privJson.data.event.slug;
    });

    it("does NOT expose draft events on the public endpoint", async () => {
      const res = await testFetch(`${BASE_URL}/api/events/${draftEventSlug}`);
      assert.equal(res.status, 404);
      const json = await res.json();
      assert.equal(json.success, false);
      assert.ok(json.message.includes("not publicly accessible"));
    });

    it("does NOT expose committee-only private events on the public endpoint", async () => {
      const res = await testFetch(`${BASE_URL}/api/events/${privateEventSlug}`);
      assert.equal(res.status, 404);
      const json = await res.json();
      assert.equal(json.success, false);
    });

    it("allows public unauthenticated users to view eligible published public events", async () => {
      const res = await testFetch(`${BASE_URL}/api/events/${createdEventSlug}`);
      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.equal(
        json.data.event.title,
        "P5-Maha Ashtami Pushpanjali & Sandhi Puja"
      );
      assert.equal(json.data.event.committeeName, committeeA.name);
      assert.equal(json.data.event.committeeSlug, committeeA.slug);

      // Verify no internal secret/audit data is exposed
      const untypedEvent = json.data.event as Record<string, unknown>;
      assert.equal(untypedEvent.committeeId, undefined);
      assert.equal(untypedEvent.createdBy, undefined);
      assert.equal(untypedEvent.updatedBy, undefined);
    });
  });

  describe("4. Cancellation & Lifecycle Management", () => {
    it("allows committee admin to cancel an event and records EVENT_CANCELLED audit log", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events/${createdEventId}`,
        {
          method: "DELETE",
          headers: {
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(json.message.includes("cancelled successfully"));

      // Verify event status is updated to CANCELLED in database
      const dbEvent = await Event.findById(createdEventId);
      assert.ok(dbEvent);
      assert.equal(dbEvent.status, "CANCELLED");

      // Verify public endpoint reflects CANCELLED status
      const pubRes = await testFetch(`${BASE_URL}/api/events/${createdEventSlug}`);
      assert.equal(pubRes.status, 200);
      const pubJson = await pubRes.json();
      assert.equal(pubJson.data.event.status, "CANCELLED");

      // Verify AuditLog for cancellation
      const audit = await AuditLog.findOne({
        action: "EVENT_CANCELLED",
        committeeId: new mongoose.Types.ObjectId(committeeA.id),
        "metadata.eventId": createdEventId,
      });
      assert.ok(audit, "Expected EVENT_CANCELLED audit record");
    });
  });

  describe("5. Validation & Edge Cases", () => {
    it("rejects invalid dates when end date is earlier than start date", async () => {
      const now = new Date();
      const start = new Date(now.getTime() + 86400000).toISOString();
      const endEarlier = new Date(now.getTime() + 40000000).toISOString();

      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Invalid Date Range Event",
            description: "Test event with end date before start date.",
            eventType: "WORKSHOP",
            festivalType: "DURGA_PUJA",
            startDate: start,
            endDate: endEarlier,
            venueName: "Hall",
            venueAddress: "Address",
          }),
        }
      );

      assert.equal(res.status, 400);
      const json = await res.json();
      assert.equal(json.success, false);
      assert.ok(json.errors?.endDate);
    });

    it("rejects invalid request payloads with missing required fields", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            // Missing title, description, venue
            eventType: "WORKSHOP",
            festivalType: "DURGA_PUJA",
          }),
        }
      );

      assert.equal(res.status, 400);
      const json = await res.json();
      assert.equal(json.success, false);
      assert.ok(json.errors?.title);
      assert.ok(json.errors?.venueName);
    });

    it("requires customFestivalName when festivalType is CUSTOM or OTHER", async () => {
      const now = new Date();
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({
            title: "P5-Custom Festival Without Custom Name",
            description: "Testing custom festival validation requirement.",
            eventType: "FESTIVAL",
            festivalType: "CUSTOM",
            startDate: new Date(now.getTime() + 86400000).toISOString(),
            endDate: new Date(now.getTime() + 90000000).toISOString(),
            venueName: "Ground",
            venueAddress: "Address",
          }),
        }
      );

      assert.equal(res.status, 400);
      const json = await res.json();
      assert.equal(json.success, false);
      assert.ok(json.errors?.customFestivalName);
    });

    it("handles duplicate titles safely with unique slugs", async () => {
      const now = new Date();
      const payload = {
        title: "P5-Annual Jagannath Rath Yatra",
        description: "Grand chariot procession with kirtan and prasadam distribution.",
        eventType: "PROCESSION",
        festivalType: "JAGANNATH_RATH_YATRA",
        startDate: new Date(now.getTime() + 150000000).toISOString(),
        endDate: new Date(now.getTime() + 155000000).toISOString(),
        venueName: "Rath Road",
        venueAddress: "Grand Avenue",
        status: "PUBLISHED",
      };

      const res1 = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify(payload),
        }
      );
      assert.equal(res1.status, 201);
      const json1 = await res1.json();

      const res2 = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify(payload),
        }
      );
      assert.equal(res2.status, 201);
      const json2 = await res2.json();

      assert.notEqual(json1.data.event.slug, json2.data.event.slug);
      assert.ok(json2.data.event.slug.startsWith(json1.data.event.slug));
    });

    it("supports pagination and filtering on the committee event list", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events?status=PUBLISHED&limit=2&page=1`,
        {
          headers: {
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(Array.isArray(json.data.events));
      assert.ok(json.data.events.length <= 2);
      assert.ok(json.data.total >= 1);
      assert.equal(json.data.page, 1);
      assert.equal(json.data.limit, 2);
      // All returned events should have status PUBLISHED
      for (const ev of json.data.events) {
        assert.equal(ev.status, "PUBLISHED");
      }
    });

    it("allows permanent deletion for draft events with EVENT_DELETED audit log", async () => {
      // Find the draft event id
      const draftEvent = await Event.findOne({ slug: draftEventSlug });
      assert.ok(draftEvent);

      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events/${draftEvent._id}?permanent=true`,
        {
          method: "DELETE",
          headers: {
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const json = await res.json();
      assert.equal(json.success, true);
      assert.ok(json.message.includes("deleted permanently"));

      // Verify deletion from database
      const check = await Event.findById(draftEvent._id);
      assert.equal(check, null);

      // Verify AuditLog for deletion
      const audit = await AuditLog.findOne({
        action: "EVENT_DELETED",
        committeeId: new mongoose.Types.ObjectId(committeeA.id),
        "metadata.eventId": draftEvent._id.toString(),
      });
      assert.ok(audit, "Expected EVENT_DELETED audit record");
    });
  });
});
