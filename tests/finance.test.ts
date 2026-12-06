import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { User } from "../src/models/User.ts";
import { Session } from "../src/models/Session.ts";
import { Committee } from "../src/models/Committee.ts";
import { CommitteeMembership } from "../src/models/CommitteeMembership.ts";
import { Event } from "../src/models/Event.ts";
import { Donation } from "../src/models/Donation.ts";
import { Expense } from "../src/models/Expense.ts";
import { ReceiptSequence } from "../src/models/ReceiptSequence.ts";
import { AuditLog } from "../src/models/AuditLog.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";
import { hashPassword } from "../src/lib/auth/password.ts";

function sanitizeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  const formulaTriggers = ["=", "+", "-", "@", "\t", "\r"];
  if (formulaTriggers.some((trigger) => str.startsWith(trigger))) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}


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

describe("Phase 7: Donations, Receipts & Financial Reports", () => {
  let financeManagerA: { id: string; sessionToken: string; email: string };
  let adminA: { id: string; sessionToken: string; email: string };
  let financeManagerB: { id: string; sessionToken: string; email: string };
  let donorUser: { id: string; sessionToken: string; email: string };
  let regularUser: { id: string; sessionToken: string; email: string };

  let committeeA: { id: string; slug: string; name: string };
  let committeeB: { id: string; slug: string; name: string };
  let eventA: { id: string; title: string };

  let verifiedDonationId: string = "";
  let pendingDonationId: string = "";
  let recordedExpenseId: string = "";

  before(async () => {
    try {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(MONGODB_URI);
      }

    // Clean up previous test artifacts
    await Donation.deleteMany({});
    await Expense.deleteMany({});
    await ReceiptSequence.deleteMany({});
    await CommitteeMembership.deleteMany({
      committeeId: {
        $in: await Committee.find({
          $or: [{ name: { $regex: /^P7-/i } }, { slug: { $regex: /^p7-/i } }],
        }).distinct("_id"),
      },
    });
    await Committee.deleteMany({
      $or: [{ name: { $regex: /^P7-/i } }, { slug: { $regex: /^p7-/i } }],
    });
    await User.deleteMany({ email: { $regex: /@p7test\.local$/i } });

    const passwordHash = await hashPassword("Secret123!");

    // Helper to create verified user with active session
    async function createUserWithSession(
      name: string,
      email: string,
      globalRole: "USER" | "SUPER_ADMIN" = "USER"
    ) {
      const user: any = await User.create({
        name,
        email,
        normalizedEmail: email.toLowerCase().trim(),
        passwordHash,
        globalRole,
        accountStatus: "ACTIVE",
        emailVerifiedAt: new Date(),
        registrationCategory: "COMMITTEE_MEMBER",
      });

      const rawToken = generateRandomToken();
      const tokenHash = hashToken(rawToken);

      await Session.create({
        userId: user._id,
        tokenHash: tokenHash,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      return { id: user._id.toString(), sessionToken: rawToken, email };
    }

    financeManagerA = await createUserWithSession("P7 Finance Manager A", "fin-a@p7test.local");
    adminA = await createUserWithSession("P7 Admin A", "admin-a@p7test.local");
    financeManagerB = await createUserWithSession("P7 Finance Manager B", "fin-b@p7test.local");
    donorUser = await createUserWithSession("P7 Donor Patron", "donor@p7test.local");
    regularUser = await createUserWithSession("P7 Regular Member", "regular@p7test.local");

    // Create Committee A
    const cA = await Committee.create({
      name: "P7 Salt Lake Durga Puja Committee",
      slug: "p7-salt-lake-puja",
      description: "Premier cultural festival committee",
      festivalTypes: ["DURGA_PUJA"],
      city: "Kolkata",
      state: "West Bengal",
      country: "India",
      address: "FD Block Ground, Salt Lake",
      contactEmail: "fdblock@p7test.local",
      contactPhone: "+91 9830000001",
      createdBy: new mongoose.Types.ObjectId(adminA.id),
      status: "ACTIVE",
    });
    committeeA = { id: cA._id.toString(), slug: cA.slug, name: cA.name };

    // Create Committee B
    const cB = await Committee.create({
      name: "P7 Bandra Ganesh Festival",
      slug: "p7-bandra-ganesh",
      description: "Bandra cultural club",
      festivalTypes: ["GANESH_PUJA"],
      city: "Mumbai",
      state: "Maharashtra",
      country: "India",
      createdBy: new mongoose.Types.ObjectId(financeManagerB.id),
      status: "ACTIVE",
    });
    committeeB = { id: cB._id.toString(), slug: cB.slug, name: cB.name };

    // Create Event in Committee A
    const ev = await Event.create({
      committeeId: cA._id,
      title: "Maha Navami Sandhi Puja",
      slug: `maha-navami-sandhi-${Date.now()}`,
      eventType: "PUJA_CEREMONY",
      festivalType: "DURGA_PUJA",
      description: "Auspicious 108 lotus offering",
      startDate: new Date("2026-10-20T10:00:00Z"),
      endDate: new Date("2026-10-20T12:00:00Z"),
      timeZone: "Asia/Kolkata",
      venueName: "Main Mandap",
      venueAddress: "FD Block Ground, Salt Lake",
      visibility: "PUBLIC",
      status: "PUBLISHED",
      createdBy: new mongoose.Types.ObjectId(adminA.id),
    });
    eventA = { id: ev._id.toString(), title: ev.title };

    // Setup Memberships
    // Finance Manager A in Committee A
    await CommitteeMembership.create({
      userId: new mongoose.Types.ObjectId(financeManagerA.id),
      committeeId: cA._id,
      role: "FINANCE_MANAGER",
      status: "ACTIVE",
      joinedAt: new Date(),
    });

    // Admin A in Committee A
    await CommitteeMembership.create({
      userId: new mongoose.Types.ObjectId(adminA.id),
      committeeId: cA._id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
      joinedAt: new Date(),
    });

    // Finance Manager B in Committee B
    await CommitteeMembership.create({
      userId: new mongoose.Types.ObjectId(financeManagerB.id),
      committeeId: cB._id,
      role: "FINANCE_MANAGER",
      status: "ACTIVE",
      joinedAt: new Date(),
    });

    // Regular user is an ordinary member of Committee A (NOT finance manager)
    await CommitteeMembership.create({
      userId: new mongoose.Types.ObjectId(regularUser.id),
      committeeId: cA._id,
      role: "COMMITTEE_MEMBER",
      status: "ACTIVE",
      joinedAt: new Date(),
    });
    } catch (err) {
      console.error("FATAL ERROR IN BEFORE HOOK:", err);
      throw err;
    }
  });

  after(async () => {
    // Keep test data clean
  });

  /* ------------------------------------------------------------------ */
  /* 1. Donation Recording & Authorization                              */
  /* ------------------------------------------------------------------ */
});
