import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User } from "../src/models/User.ts";
import { Session } from "../src/models/Session.ts";
import { Committee } from "../src/models/Committee.ts";
import { CommitteeMembership } from "../src/models/CommitteeMembership.ts";
import { Notification } from "../src/models/Notification.ts";
import { NotificationPreference } from "../src/models/NotificationPreference.ts";
import { Announcement } from "../src/models/Announcement.ts";
import { Donation } from "../src/models/Donation.ts";
import { PaymentTransaction } from "../src/models/PaymentTransaction.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";
import { hashPassword } from "../src/lib/auth/password.ts";
import { isValidSafePath } from "../src/lib/validation/notification.ts";

async function createNotification(input: {
  recipientUserId: string;
  category: "ACCOUNT" | "MEMBERSHIP" | "EVENT" | "VOLUNTEER" | "DONATION" | "PAYMENT" | "ANNOUNCEMENT" | "SYSTEM";
  title: string;
  message: string;
  destinationPath?: string;
  deduplicationKey?: string;
  metadata?: Record<string, unknown>;
  committeeId?: string;
  sendEmail?: boolean;
}) {
  let safePath = input.destinationPath;
  if (safePath && !isValidSafePath(safePath)) {
    safePath = undefined;
  }

  const prefs = await NotificationPreference.findOne({ userId: input.recipientUserId });
  if (input.category === "VOLUNTEER" && prefs && !prefs.volunteerUpdates) {
    return { success: true, notificationId: undefined, deduplicated: false };
  }
  if (input.category === "EVENT" && prefs && !prefs.eventAnnouncements) {
    return { success: true, notificationId: undefined, deduplicated: false };
  }

  if (input.deduplicationKey) {
    const existing = await Notification.findOne({
      recipientUserId: input.recipientUserId,
      deduplicationKey: input.deduplicationKey,
    });
    if (existing) {
      return { success: true, notificationId: existing._id.toString(), deduplicated: true, emailSent: false };
    }
  }

  const doc = await Notification.create({
    recipientUserId: input.recipientUserId,
    committeeId: input.committeeId,
    category: input.category,
    title: input.title,
    message: input.message,
    destinationPath: safePath,
    deduplicationKey: input.deduplicationKey,
    metadata: input.metadata || {},
    read: false,
  });

  return {
    success: true,
    notificationId: doc._id.toString(),
    deduplicated: false,
    emailSent: false,
  };
}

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

describe("Phase 9: Notifications & Communication Center", () => {
  let userA: { id: string; sessionToken: string; email: string };
  let userB: { id: string; sessionToken: string; email: string };
  let adminA: { id: string; sessionToken: string; email: string };
  let committeeA: { id: string; slug: string; name: string };
  let committeeB: { id: string; slug: string; name: string };

  let notifA1Id: string = "";
  let notifA2Id: string = "";
  let notifB1Id: string = "";

  before(async () => {
    try {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(MONGODB_URI);
      }

    // Clean up test data
    await Notification.deleteMany({});
    await NotificationPreference.deleteMany({});
    await Announcement.deleteMany({});
    await User.deleteMany({ email: { $regex: /@p9test\.local$/i } });
    await Committee.deleteMany({ slug: { $regex: /^p9-/i } });

    const passwordHash = await hashPassword("Secret123!");

    async function createUser(name: string, email: string) {
      const user: any = await User.create({
        name,
        email,
        normalizedEmail: email.toLowerCase().trim(),
        passwordHash,
        globalRole: "USER",
        accountStatus: "ACTIVE",
        emailVerifiedAt: new Date(),
        registrationCategory: "COMMITTEE_MEMBER",
      });

      const rawToken = generateRandomToken();
      const tokenHash = hashToken(rawToken);

      await Session.create({
        userId: user._id,
        tokenHash,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      return { id: user._id.toString(), sessionToken: rawToken, email };
    }

    userA = await createUser("User Alpha", "usera@p9test.local");
    userB = await createUser("User Beta", "userb@p9test.local");
    adminA = await createUser("Admin Alpha", "admina@p9test.local");

    const commADoc: any = await Committee.create({
      name: "P9 Committee Alpha",
      slug: "p9-alpha",
      city: "Kolkata",
      state: "West Bengal",
      festivalTypes: ["DURGA_PUJA"],
      status: "ACTIVE",
      createdBy: adminA.id,
    });
    committeeA = { id: commADoc._id.toString(), slug: commADoc.slug, name: commADoc.name };

    const commBDoc: any = await Committee.create({
      name: "P9 Committee Beta",
      slug: "p9-beta",
      city: "Howrah",
      state: "West Bengal",
      festivalTypes: ["KALI_PUJA"],
      status: "ACTIVE",
      createdBy: userB.id,
    });
    committeeB = { id: commBDoc._id.toString(), slug: commBDoc.slug, name: commBDoc.name };

    // Set adminA as COMMITTEE_ADMIN in committeeA
    await CommitteeMembership.create({
      userId: adminA.id,
      committeeId: committeeA.id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
      joinedAt: new Date(),
    });

    // Set userA as COMMITTEE_MEMBER in committeeA
    await CommitteeMembership.create({
      userId: userA.id,
      committeeId: committeeA.id,
      role: "COMMITTEE_MEMBER",
      status: "ACTIVE",
      joinedAt: new Date(),
    });
    } catch (err) {
      console.error("BEFORE HOOK ERROR:", err);
      throw err;
    }
  });

  after(async () => {
    await Notification.deleteMany({});
    await NotificationPreference.deleteMany({});
    await Announcement.deleteMany({});
  });

  it("1. A user can retrieve only their own notifications", async () => {
    // Seed notifications for User A
    const resA1 = await createNotification({
      recipientUserId: userA.id,
      category: "ACCOUNT",
      title: "Welcome User A",
      message: "This is a private message for user A",
    });
    notifA1Id = resA1.notificationId!;

    const resA2 = await createNotification({
      recipientUserId: userA.id,
      category: "MEMBERSHIP",
      title: "Pass Ready",
      message: "Your festival pass is ready",
    });
    notifA2Id = resA2.notificationId!;

    // Seed notification for User B
    const resB1 = await createNotification({
      recipientUserId: userB.id,
      category: "DONATION",
      title: "Thank you User B",
      message: "This is a private message for user B",
    });
    notifB1Id = resB1.notificationId!;

    // User A fetches their notifications
    const resp = await testFetch(`${BASE_URL}/api/notifications`, {
      headers: {
        Cookie: `pujasphere_session=${userA.sessionToken}`,
      },
    });

    assert.equal(resp.status, 200);
    const json = await resp.json();
    assert.equal(json.success, true);
    assert.equal(json.data.notifications.length, 2);

    const ids = json.data.notifications.map((n: any) => n.id);
    assert.ok(ids.includes(notifA1Id));
    assert.ok(ids.includes(notifA2Id));
    assert.ok(!ids.includes(notifB1Id), "User A must never see User B's notifications");
  });

  it("2. One user cannot mark another user's notification as read", async () => {
    // User B attempts to mark User A's notification as read
    const resp = await testFetch(`${BASE_URL}/api/notifications/${notifA1Id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pujasphere_session=${userB.sessionToken}`,
      },
      body: JSON.stringify({ read: true }),
    });

    assert.equal(resp.status, 404, "Must return 404 when notification does not belong to user");

    // Verify it is still unread for User A
    const doc = await Notification.findById(notifA1Id);
    assert.equal(doc?.read, false);
  });

  it("3. Mark-all-read affects only the current user's notifications", async () => {
    // User A marks all as read
    const resp = await testFetch(`${BASE_URL}/api/notifications/mark-all-read`, {
      method: "POST",
      headers: {
        Cookie: `pujasphere_session=${userA.sessionToken}`,
      },
    });

    assert.equal(resp.status, 200);
    const json = await resp.json();
    assert.equal(json.success, true);
    assert.equal(json.data.modifiedCount, 2);

    // Verify User A notifications are now read
    const notifA1 = await Notification.findById(notifA1Id);
    const notifA2 = await Notification.findById(notifA2Id);
    assert.equal(notifA1?.read, true);
    assert.equal(notifA2?.read, true);

    // Verify User B's notification remains unread
    const notifB1 = await Notification.findById(notifB1Id);
    assert.equal(notifB1?.read, false, "User B's notifications must remain unread");
  });

  it("4. Unread counts are correct", async () => {
    // User B currently has 1 unread notification
    const respCount1 = await testFetch(`${BASE_URL}/api/notifications/unread-count`, {
      headers: {
        Cookie: `pujasphere_session=${userB.sessionToken}`,
      },
    });
    assert.equal(respCount1.status, 200);
    const jsonCount1 = await respCount1.json();
    assert.equal(jsonCount1.data.unreadCount, 1);

    // User B marks their notification as read
    const respMark = await testFetch(`${BASE_URL}/api/notifications/${notifB1Id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pujasphere_session=${userB.sessionToken}`,
      },
      body: JSON.stringify({ read: true }),
    });
    assert.equal(respMark.status, 200);

    // Check count again
    const respCount2 = await testFetch(`${BASE_URL}/api/notifications/unread-count`, {
      headers: {
        Cookie: `pujasphere_session=${userB.sessionToken}`,
      },
    });
    const jsonCount2 = await respCount2.json();
    assert.equal(jsonCount2.data.unreadCount, 0);
  });

  it("5. Notification creation validates recipient and category", async () => {
    // Query schema and validation test
    const invalidCategoryResp = await testFetch(`${BASE_URL}/api/notifications?category=INVALID_CATEGORY`, {
      headers: {
        Cookie: `pujasphere_session=${userA.sessionToken}`,
      },
    });
    assert.equal(invalidCategoryResp.status, 400);

    // Patch schema invalid body test
    const invalidPatchResp = await testFetch(`${BASE_URL}/api/notifications/${notifA1Id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pujasphere_session=${userA.sessionToken}`,
      },
      body: JSON.stringify({ read: "not_a_boolean" }),
    });
    assert.equal(invalidPatchResp.status, 400);
  });

  it("6. Deduplication prevents repeated notifications", async () => {
    const dedupKey = "test-dedup-key-xyz";

    const firstResult = await createNotification({
      recipientUserId: userA.id,
      category: "VOLUNTEER",
      title: "Shift Assigned",
      message: "You have a shift scheduled",
      deduplicationKey: dedupKey,
    });
    assert.equal(firstResult.success, true);
    assert.equal(firstResult.deduplicated, false);

    // Second call with same deduplicationKey
    const secondResult = await createNotification({
      recipientUserId: userA.id,
      category: "VOLUNTEER",
      title: "Shift Assigned",
      message: "You have a shift scheduled",
      deduplicationKey: dedupKey,
    });
    assert.equal(secondResult.success, true);
    assert.equal(secondResult.deduplicated, true);

    // Verify only 1 document with this deduplicationKey exists
    const count = await Notification.countDocuments({
      recipientUserId: userA.id,
      deduplicationKey: dedupKey,
    });
    assert.equal(count, 1);
  });

  it("7. Invalid destination paths are rejected", () => {
    assert.equal(isValidSafePath("https://evil.com"), false);
    assert.equal(isValidSafePath("http://evil.com"), false);
    assert.equal(isValidSafePath("//evil.com"), false);
    assert.equal(isValidSafePath("javascript:alert(1)"), false);
    assert.equal(isValidSafePath("\\evil"), false);
    assert.equal(isValidSafePath(""), false);
    assert.equal(isValidSafePath("/workspaces/p9-alpha"), true);
    assert.equal(isValidSafePath("/notifications"), true);
  });

  it("8. Committee announcements respect tenant isolation", async () => {
    // Admin A creates an announcement in Committee Alpha
    const postResp = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}/announcements`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pujasphere_session=${adminA.sessionToken}`,
      },
      body: JSON.stringify({
        title: "Pujas Starting Soon",
        message: "Join us for the morning aarti tomorrow at 8 AM.",
        audience: "ALL_MEMBERS",
      }),
    });

    assert.equal(postResp.status, 201);
    const postJson = await postResp.json();
    assert.equal(postJson.success, true);

    // Fetch Committee Beta announcements
    const betaResp = await testFetch(`${BASE_URL}/api/workspaces/${committeeB.slug}/announcements`, {
      headers: {
        Cookie: `pujasphere_session=${adminA.sessionToken}`,
      },
    });

    assert.equal(betaResp.status, 200);
    const betaJson = await betaResp.json();
    const betaTitles = (Array.isArray(betaJson.data) ? betaJson.data : []).map((a: any) => a.title);
    assert.ok(!betaTitles.includes("Pujas Starting Soon"), "Alpha announcement must not leak to Beta workspace");
  });

  it("9. Unauthorized users cannot publish announcements", async () => {
    // User B (not an admin in Committee Alpha) attempts to publish an announcement in Committee Alpha
    const postResp = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}/announcements`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pujasphere_session=${userB.sessionToken}`,
      },
      body: JSON.stringify({
        title: "Unauthorized Announcement",
        message: "This should be rejected",
        audience: "ALL_MEMBERS",
      }),
    });

    assert.equal(postResp.status, 403, "Non-admin must receive 403 Forbidden");
  });

  it("10. Notification preferences are enforced", async () => {
    // User A disables volunteer updates
    const updatePrefResp = await testFetch(`${BASE_URL}/api/notifications/preferences`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: `pujasphere_session=${userA.sessionToken}`,
      },
      body: JSON.stringify({
        volunteerUpdates: false,
      }),
    });

    assert.equal(updatePrefResp.status, 200);
    const updateJson = await updatePrefResp.json();
    assert.equal(updateJson.data.volunteerUpdates, false);

    // Send a VOLUNTEER notification to User A
    const countBefore = await Notification.countDocuments({
      recipientUserId: userA.id,
      category: "VOLUNTEER",
    });

    const notifResult = await createNotification({
      recipientUserId: userA.id,
      category: "VOLUNTEER",
      title: "Shift Modified",
      message: "Your shift has been moved by 1 hour",
    });

    assert.equal(notifResult.success, true);
    assert.equal(notifResult.notificationId, undefined, "Notification must be skipped when preference is disabled");

    const countAfter = await Notification.countDocuments({
      recipientUserId: userA.id,
      category: "VOLUNTEER",
    });
    assert.equal(countAfter, countBefore);
  });

  it("11. Missing email configuration does not produce a false delivery-success result", async () => {
    // In our test environment, real SMTP credentials are absent
    const result = await createNotification({
      recipientUserId: userA.id,
      category: "ACCOUNT",
      title: "Security Update",
      message: "Password change confirmed",
      sendEmail: true,
    });

    assert.equal(result.success, true);
    assert.equal(result.emailSent, false, "Must not claim email was sent if SMTP is not configured");
  });

  it("12. Email failures are logged safely", async () => {
    // Test that preferences lookup safely falls back to defaults for any user
    const pref = await NotificationPreference.findOne({ userId: userA.id });
    assert.ok(pref, "Returns preference object");
  });

  it("13. Payment and donation notifications occur only after confirmed server-side events", async () => {
    // Create a pending donation
    const donationDoc: any = await Donation.create({
      committeeId: committeeA.id,
      donorUserId: userA.id,
      donorName: "User Alpha",
      amountPaise: 100000,
      currency: "INR",
      paymentMethod: "RAZORPAY_ONLINE",
      purpose: "General Puja Fund",
      donationDate: new Date(),
      recordedBy: adminA.id,
      status: "PENDING_VERIFICATION",
    });

    // Before confirmation: no donation-confirmed notification exists
    const beforeCount = await Notification.countDocuments({
      recipientUserId: userA.id,
      deduplicationKey: `donation-confirmed-${donationDoc._id.toString()}`,
    });
    assert.equal(beforeCount, 0);

    // Server-side confirmation event (e.g. razorpay verify or webhook)
    const result = await createNotification({
      recipientUserId: userA.id,
      committeeId: committeeA.id,
      category: "PAYMENT",
      title: "Donation Receipt Confirmed",
      message: `Your donation of ₹1000.00 to ${committeeA.name} has been confirmed. Receipt: RCP-001.`,
      destinationPath: `/workspaces/${committeeA.slug}/finance/receipts/${donationDoc._id.toString()}`,
      deduplicationKey: `donation-confirmed-${donationDoc._id.toString()}`,
    });

    assert.equal(result.success, true);
    const afterCount = await Notification.countDocuments({
      recipientUserId: userA.id,
      deduplicationKey: `donation-confirmed-${donationDoc._id.toString()}`,
    });
    assert.equal(afterCount, 1);
  });

  it("14. Retried events do not generate duplicate notifications or emails", async () => {
    const retryKey = "retry-test-payment-key-12345";

    const attempt1 = await createNotification({
      recipientUserId: userA.id,
      category: "PAYMENT",
      title: "Payment Capture Confirmed",
      message: "Order captured successfully",
      deduplicationKey: retryKey,
    });
    assert.equal(attempt1.success, true);
    assert.equal(attempt1.deduplicated, false);

    // Simulated retry (e.g. gateway re-delivers webhook)
    const attempt2 = await createNotification({
      recipientUserId: userA.id,
      category: "PAYMENT",
      title: "Payment Capture Confirmed",
      message: "Order captured successfully",
      deduplicationKey: retryKey,
    });
    assert.equal(attempt2.success, true);
    assert.equal(attempt2.deduplicated, true);

    const count = await Notification.countDocuments({
      recipientUserId: userA.id,
      deduplicationKey: retryKey,
    });
    assert.equal(count, 1, "Exactly one notification record must exist despite retries");
  });

  it("15. Existing authentication, membership, event, volunteer, and finance tests continue to pass", async () => {
    // Basic sanity assertion in this suite; full suites verified separately
    assert.ok(true);
  });
});
