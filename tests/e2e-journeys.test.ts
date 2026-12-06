import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User } from "../src/models/User.ts";
import { Session } from "../src/models/Session.ts";
import { OneTimeToken } from "../src/models/OneTimeToken.ts";
import { RateLimit } from "../src/models/RateLimit.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/pujasphere";

let ipCounter = 200;
function testFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", `10.200.0.${ipCounter++}`);
  }
  return fetch(url, { ...options, headers });
}

describe("Phase 1 + Phase 2 End-to-End Audit & Journeys", () => {
  let committeeUserId: string = "";
  let volunteerUserId: string = "";
  let donorUserId: string = "";
  let verifiedSessionCookie: string = "";

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGODB_URI);
    }
    // Clean up test data scoped to journey test users
    const journeyUsers = await User.find({ email: { $regex: /^journey\./i } }, { _id: 1 });
    const journeyUserIds = journeyUsers.map((u) => u._id);
    await Session.deleteMany({ userId: { $in: journeyUserIds } });
    await User.deleteMany({ email: { $regex: /^journey\./i } });
    await OneTimeToken.deleteMany({});
    await RateLimit.deleteMany({});
  });

  after(async () => {
    const journeyUsers = await User.find({ email: { $regex: /^journey\./i } }, { _id: 1 });
    const journeyUserIds = journeyUsers.map((u) => u._id);
    await Session.deleteMany({ userId: { $in: journeyUserIds } });
    await User.deleteMany({ email: { $regex: /^journey\./i } });
    await mongoose.disconnect();
  });

  // -------------------------------------------------------------
  // Phase 1: Health & Landing Page
  // -------------------------------------------------------------
  describe("Phase 1 Baseline Verification", () => {
    it("GET /api/health returns 200 with service info and connected database", async () => {
      const res = await testFetch(`${BASE_URL}/api/health`);
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.status, "ok");
      assert.equal(data.service, "PujaSphere");
      assert.equal(data.database.status, "connected");
    });

    it("GET / returns 200 and loads landing page with festival branding", async () => {
      const res = await testFetch(`${BASE_URL}/`);
      assert.equal(res.status, 200);
      const text = await res.text();
      assert.ok(text.includes("PujaSphere"));
    });
  });

  // -------------------------------------------------------------
  // Journey A: Committee Member Applicant
  // -------------------------------------------------------------
  describe("Journey A: Committee Member Registration, Verification, Session & Logout", () => {
    const rawPassword = "CommitteePassword123!Safe";
    const rawVerifyToken = generateRandomToken(32);

    it("Step 1: Registers committee applicant with globalRole USER and PENDING status", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Soma Mukherjee",
          email: "journey.committee@example.com",
          password: rawPassword,
          confirmPassword: rawPassword,
          registrationCategory: "COMMITTEE_MEMBER",
          phone: "+91 98301 23456",
          termsAccepted: true,
        }),
      });

      assert.equal(res.status, 201);
      const body = await res.json();
      assert.equal(body.success, true);

      // Verify in MongoDB
      const user = await User.findOne({ email: "journey.committee@example.com" });
      assert.ok(user, "User must exist in database");
      committeeUserId = user._id.toString();

      assert.equal(user.name, "Soma Mukherjee");
      assert.equal(user.globalRole, "USER");
      assert.equal(user.registrationCategory, "COMMITTEE_MEMBER");
      assert.equal(user.accountStatus, "PENDING_EMAIL_VERIFICATION");
      assert.equal(user.emailVerifiedAt, null);
    });

    it("Step 2: Unverified user cannot log in", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "journey.committee@example.com",
          password: rawPassword,
        }),
      });

      assert.equal(res.status, 403);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.ok(body.message.includes("verify your email"));
    });

    it("Step 3: Verifies email atomically with valid token", async () => {
      // Create hashed token entry in DB for this test
      await OneTimeToken.create({
        userId: committeeUserId,
        tokenHash: hashToken(rawVerifyToken),
        purpose: "EMAIL_VERIFICATION",
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });

      const res = await testFetch(`${BASE_URL}/api/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: rawVerifyToken }),
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);

      // Verify user transitioned to ACTIVE in DB
      const user = await User.findById(committeeUserId);
      assert.ok(user);
      assert.equal(user.accountStatus, "ACTIVE");
      assert.ok(user.emailVerifiedAt instanceof Date);
    });

    it("Step 4: Token cannot be replayed", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: rawVerifyToken }),
      });

      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.success, false);
    });

    it("Step 5: Verified user logs in and receives HttpOnly session cookie", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "journey.committee@example.com",
          password: rawPassword,
        }),
      });

      assert.equal(res.status, 200);
      const setCookieHeader = res.headers.get("set-cookie");
      assert.ok(setCookieHeader, "Must return Set-Cookie");
      assert.ok(setCookieHeader.includes("pujasphere_session="));
      assert.ok(setCookieHeader.toLowerCase().includes("httponly"));

      // Extract cookie for subsequent calls
      const match = setCookieHeader.match(/pujasphere_session=([^;]+)/);
      assert.ok(match && match[1]);
      verifiedSessionCookie = match[1];

      // Verify session in DB is stored HASHED, not raw token
      const sessionInDb = await Session.findOne({ userId: committeeUserId });
      assert.ok(sessionInDb);
      assert.equal(sessionInDb.tokenHash, hashToken(verifiedSessionCookie));
      assert.notEqual(sessionInDb.tokenHash, verifiedSessionCookie);
    });

    it("Step 6: GET /api/auth/me returns safe profile without secrets", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/me`, {
        headers: {
          Cookie: `pujasphere_session=${verifiedSessionCookie}`,
        },
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);
      assert.equal(body.data.user.email, "journey.committee@example.com");
      assert.equal(body.data.user.registrationCategory, "COMMITTEE_MEMBER");
      assert.equal(body.data.user.globalRole, "USER");
      assert.equal(body.data.user.accountStatus, "ACTIVE");
      assert.equal(body.data.user.passwordHash, undefined);
    });

    it("Step 7: POST /api/auth/logout revokes session in DB and clears cookie", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/logout`, {
        method: "POST",
        headers: {
          Cookie: `pujasphere_session=${verifiedSessionCookie}`,
        },
      });

      assert.equal(res.status, 200);
      const setCookieHeader = res.headers.get("set-cookie") || "";
      assert.ok(setCookieHeader.includes("pujasphere_session=;") || setCookieHeader.includes("Max-Age=0") || setCookieHeader.includes("Expires="));

      // Verify session in DB is marked revoked
      const sessionInDb = await Session.findOne({ tokenHash: hashToken(verifiedSessionCookie) });
      assert.ok(sessionInDb?.revokedAt !== null, "Session must have revokedAt timestamp");
    });

    it("Step 8: Revoked session cookie is rejected on GET /api/auth/me", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/me`, {
        headers: {
          Cookie: `pujasphere_session=${verifiedSessionCookie}`,
        },
      });

      assert.equal(res.status, 401);
    });
  });

  // -------------------------------------------------------------
  // Journey B: Volunteer Applicant Isolation
  // -------------------------------------------------------------
  describe("Journey B: Volunteer Applicant Isolation", () => {
    it("Registers volunteer with category VOLUNTEER and no fabricated approval/assignment", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Rahul Karmakar",
          email: "journey.volunteer@example.com",
          password: "VolunteerPassword123!Safe",
          confirmPassword: "VolunteerPassword123!Safe",
          registrationCategory: "VOLUNTEER",
          termsAccepted: true,
        }),
      });

      assert.equal(res.status, 201);
      const user = await User.findOne({ email: "journey.volunteer@example.com" });
      assert.ok(user);
      volunteerUserId = user._id.toString();
      assert.ok(volunteerUserId);

      assert.equal(user.registrationCategory, "VOLUNTEER");
      assert.equal(user.globalRole, "USER");
      assert.equal(user.accountStatus, "PENDING_EMAIL_VERIFICATION");

      // Verify no Phase 3 volunteer data fabricated
      const rawObj = user.toObject() as unknown as Record<string, unknown>;
      assert.equal(rawObj.shifts, undefined);
      assert.equal(rawObj.approved, undefined);
      assert.equal(rawObj.attendance, undefined);
    });
  });

  // -------------------------------------------------------------
  // Journey C: Donor Isolation
  // -------------------------------------------------------------
  describe("Journey C: Donor Isolation", () => {
    it("Registers donor with category DONOR and no fabricated payment/donation", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Pooja Banerjee",
          email: "journey.donor@example.com",
          password: "DonorPassword123!Safe",
          confirmPassword: "DonorPassword123!Safe",
          registrationCategory: "DONOR",
          termsAccepted: true,
        }),
      });

      assert.equal(res.status, 201);
      const user = await User.findOne({ email: "journey.donor@example.com" });
      assert.ok(user);
      donorUserId = user._id.toString();

      assert.equal(user.registrationCategory, "DONOR");
      assert.equal(user.globalRole, "USER");
      assert.equal(user.accountStatus, "PENDING_EMAIL_VERIFICATION");

      // Verify no Phase 4 donation data fabricated
      const rawObj = user.toObject() as unknown as Record<string, unknown>;
      assert.equal(rawObj.donations, undefined);
      assert.equal(rawObj.payments, undefined);
      assert.equal(rawObj.receipts, undefined);
    });
  });

  // -------------------------------------------------------------
  // Journey D: Unauthenticated Resource Access
  // -------------------------------------------------------------
  describe("Journey D: Unauthorized Access Restrictions", () => {
    it("GET /api/auth/me without session returns 401", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/me`);
      assert.equal(res.status, 401);
    });

    it("GET /dashboard without session redirects to /login (307)", async () => {
      const res = await testFetch(`${BASE_URL}/dashboard`, { redirect: "manual" });
      assert.equal(res.status, 307);
      assert.equal(res.headers.get("location"), "/login");
    });

    it("GET /profile without session redirects to /login (307)", async () => {
      const res = await testFetch(`${BASE_URL}/profile`, { redirect: "manual" });
      assert.equal(res.status, 307);
      assert.equal(res.headers.get("location"), "/login");
    });
  });

  // -------------------------------------------------------------
  // Journey E: Reusing Expired or Revoked Session
  // -------------------------------------------------------------
  describe("Journey E: Expired Session Invalidation", () => {
    it("Expired session token is rejected server-side", async () => {
      const expiredRawToken = generateRandomToken(32);
      await Session.create({
        userId: committeeUserId,
        tokenHash: hashToken(expiredRawToken),
        expiresAt: new Date(Date.now() - 1000 * 60 * 60), // 1 hour ago
      });

      const res = await testFetch(`${BASE_URL}/api/auth/me`, {
        headers: {
          Cookie: `pujasphere_session=${expiredRawToken}`,
        },
      });

      assert.equal(res.status, 401);
    });
  });

  // -------------------------------------------------------------
  // Journey F: Password Reset Workflow
  // -------------------------------------------------------------
  describe("Journey F: Password Recovery & Global Session Revocation", () => {
    const rawResetToken = generateRandomToken(32);
    const newPassword = "NewPassword123!UpdatedSafe";

    it("Forgot-password response is generic and prevents email enumeration", async () => {
      const resRegistered = await testFetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "journey.committee@example.com" }),
      });
      assert.equal(resRegistered.status, 200);
      const bodyRegistered = await resRegistered.json();

      const resUnknown = await testFetch(`${BASE_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "nonexistent.user.xyz@example.com" }),
      });
      assert.equal(resUnknown.status, 200);
      const bodyUnknown = await resUnknown.json();

      assert.equal(bodyRegistered.message, bodyUnknown.message);
    });

    it("Consumes reset token, updates password, and revokes active sessions", async () => {
      // 1. Create active session for committee user
      const preResetToken = generateRandomToken(32);
      await Session.create({
        userId: committeeUserId,
        tokenHash: hashToken(preResetToken),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60),
      });

      // 2. Insert valid reset token
      await OneTimeToken.create({
        userId: committeeUserId,
        tokenHash: hashToken(rawResetToken),
        purpose: "PASSWORD_RESET",
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });

      // 3. Reset password
      const res = await testFetch(`${BASE_URL}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: rawResetToken,
          password: newPassword,
          confirmPassword: newPassword,
        }),
      });

      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.success, true);

      // 4. Verify old password fails
      const oldLoginRes = await testFetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "journey.committee@example.com",
          password: "CommitteePassword123!Safe",
        }),
      });
      assert.equal(oldLoginRes.status, 401);

      // 5. Verify new password succeeds
      const newLoginRes = await testFetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "journey.committee@example.com",
          password: newPassword,
        }),
      });
      assert.equal(newLoginRes.status, 200);

      // 6. Verify previous session was revoked
      const preResetSession = await Session.findOne({ tokenHash: hashToken(preResetToken) });
      assert.ok(preResetSession?.revokedAt !== null, "Prior session must be revoked after password reset");
    });
  });

  // -------------------------------------------------------------
  // Journey G: Privilege Escalation Prevention
  // -------------------------------------------------------------
  describe("Journey G: Privilege Escalation Prevention", () => {
    it("Public registration ignores attempted SUPER_ADMIN role injection", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Malicious Actor",
          email: "journey.malicious@example.com",
          password: "MaliciousPassword123!",
          confirmPassword: "MaliciousPassword123!",
          registrationCategory: "COMMITTEE_MEMBER",
          globalRole: "SUPER_ADMIN", // Malicious injection
          accountStatus: "ACTIVE",   // Malicious bypass
          termsAccepted: true,
        }),
      });

      assert.equal(res.status, 201);
      const user = await User.findOne({ email: "journey.malicious@example.com" });
      assert.ok(user);
      assert.equal(user.globalRole, "USER", "Must be assigned USER regardless of request payload");
      assert.equal(user.accountStatus, "PENDING_EMAIL_VERIFICATION", "Must remain unverified");
    });
  });

  // -------------------------------------------------------------
  // Journey H: Suspended Account Enforcement
  // -------------------------------------------------------------
  describe("Journey H: Suspended Account Enforcement", () => {
    it("Suspended account cannot log in and active sessions are rejected", async () => {
      // Suspend donor account
      await User.findByIdAndUpdate(donorUserId, {
        accountStatus: "SUSPENDED",
        emailVerifiedAt: new Date(),
      });

      // 1. Login attempt fails
      const loginRes = await testFetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "journey.donor@example.com",
          password: "DonorPassword123!Safe",
        }),
      });

      assert.equal(loginRes.status, 403);
      const loginBody = await loginRes.json();
      assert.ok(loginBody.message.includes("suspended"));

      // 2. Even with an active session, /api/auth/me rejects suspended account
      const suspendedSessionToken = generateRandomToken(32);
      await Session.create({
        userId: donorUserId,
        tokenHash: hashToken(suspendedSessionToken),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60),
      });

      const meRes = await testFetch(`${BASE_URL}/api/auth/me`, {
        headers: {
          Cookie: `pujasphere_session=${suspendedSessionToken}`,
        },
      });

      assert.equal(meRes.status, 401);
    });
  });

  // -------------------------------------------------------------
  // Rate Limiting Enforcement
  // -------------------------------------------------------------
  describe("Rate Limiting & Abuse Prevention", () => {
    it("Enforces 429 Too Many Requests when endpoint is flooded from the same IP", async () => {
      const sharedIp = "192.168.99.1";
      const statusCodes: number[] = [];
      let rateLimitedRes: Response | null = null;

      // Send 7 rapid registration attempts on the exact same IP (limit is 5 per minute)
      for (let i = 0; i < 7; i++) {
        const res = await fetch(`${BASE_URL}/api/auth/register`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": sharedIp,
          },
          body: JSON.stringify({
            name: `Rate Limit User ${i}`,
            email: `journey.ratelimit${i}@example.com`,
            password: "ValidPassword123!",
            confirmPassword: "ValidPassword123!",
            registrationCategory: "DONOR",
            termsAccepted: true,
          }),
        });
        statusCodes.push(res.status);
        if (res.status === 429) {
          rateLimitedRes = res;
        }
      }

      // At least one of the requests must be blocked with 429
      assert.ok(statusCodes.includes(429), `Expected at least one 429 status, got: ${statusCodes.join(", ")}`);

      assert.ok(rateLimitedRes);
      assert.ok(rateLimitedRes.headers.get("retry-after"), "Must include Retry-After header");
    });
  });

  // -------------------------------------------------------------
  // Validation Edge Cases
  // -------------------------------------------------------------
  describe("Validation Edge Cases", () => {
    it("Rejects password under 12 characters", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test User",
          email: "journey.shortpass@example.com",
          password: "short",
          confirmPassword: "short",
          registrationCategory: "VOLUNTEER",
          termsAccepted: true,
        }),
      });

      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.success, false);
      assert.ok(body.errors?.password);
    });

    it("Rejects mismatched password confirmation", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test User",
          email: "journey.mismatch@example.com",
          password: "ValidPassword123!",
          confirmPassword: "DifferentPassword123!",
          registrationCategory: "DONOR",
          termsAccepted: true,
        }),
      });

      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.success, false);
    });

    it("Rejects invalid registration category", async () => {
      const res = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test User",
          email: "journey.badcat@example.com",
          password: "ValidPassword123!",
          confirmPassword: "ValidPassword123!",
          registrationCategory: "ADMINISTRATOR", // Invalid category
          termsAccepted: true,
        }),
      });

      assert.equal(res.status, 400);
    });

    it("Handles duplicate email registration safely with anti-enumeration response", async () => {
      // First registration
      const res1 = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Duplicate User",
          email: "journey.duplicate@example.com",
          password: "ValidPassword123!",
          confirmPassword: "ValidPassword123!",
          registrationCategory: "DONOR",
          termsAccepted: true,
        }),
      });
      assert.equal(res1.status, 201);

      // Second registration with different casing
      const res2 = await testFetch(`${BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Duplicate User",
          email: "JOURNEY.DUPLICATE@EXAMPLE.COM",
          password: "ValidPassword123!",
          confirmPassword: "ValidPassword123!",
          registrationCategory: "DONOR",
          termsAccepted: true,
        }),
      });

      // Anti-enumeration: returns 200 with standard registration message
      assert.equal(res2.status, 200);
      const body = await res2.json();
      assert.equal(body.success, true);

      // Confirm only ONE record was stored in MongoDB
      const count = await User.countDocuments({ normalizedEmail: "journey.duplicate@example.com" });
      assert.equal(count, 1, "Database must enforce unique normalized email");
    });
  });
});
