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

});
