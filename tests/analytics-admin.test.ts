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
import { AuditLog } from "../src/models/AuditLog.ts";
import { hashToken, generateRandomToken } from "../src/lib/auth/tokens.ts";
import { hashPassword } from "../src/lib/auth/password.ts";

const BASE_URL = process.env.APP_URL || "http://localhost:3000";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/pujasphere";

let ipCounter = 1000;
function testFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("x-forwarded-for")) {
    headers.set("x-forwarded-for", `10.100.0.${ipCounter++}`);
  }
  return fetch(url, { ...options, headers });
}

describe("Phase 10: Analytics, Reporting & Platform Administration", () => {
  let superAdmin: { id: string; sessionToken: string; email: string };
  let commAdminA: { id: string; sessionToken: string; email: string };
  let normalUser: { id: string; sessionToken: string; email: string };
  let targetUser: { id: string; sessionToken: string; email: string };

  let committeeA: { id: string; slug: string; name: string };
  let committeeB: { id: string; slug: string; name: string };

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(MONGODB_URI);
    }

    // Clean up test data
    await User.deleteMany({ email: { $regex: /@p10test\.local$/i } });
    await Committee.deleteMany({ slug: { $regex: /^p10-/i } });
    await AuditLog.deleteMany({ "metadata.testRun": "p10" });

    const passwordHash = await hashPassword("Secret123!");

    async function createUser(name: string, email: string, globalRole: "SUPER_ADMIN" | "USER" = "USER") {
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
        tokenHash,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      return { id: user._id.toString(), sessionToken: rawToken, email };
    }

    superAdmin = await createUser("Super Admin", "superadmin@p10test.local", "SUPER_ADMIN");
    commAdminA = await createUser("Admin Alpha", "admina@p10test.local", "USER");
    normalUser = await createUser("Normal User", "user@p10test.local", "USER");
    targetUser = await createUser("Target User", "target@p10test.local", "USER");

    const commADoc: any = await Committee.create({
      name: "P10 Committee Alpha",
      slug: "p10-alpha",
      city: "Kolkata",
      state: "West Bengal",
      country: "India",
      festivalTypes: ["DURGA_PUJA"],
      status: "ACTIVE",
      createdBy: commAdminA.id,
    });

    const commBDoc: any = await Committee.create({
      name: "P10 Committee Beta",
      slug: "p10-beta",
      city: "Siliguri",
      state: "West Bengal",
      country: "India",
      festivalTypes: ["KALI_PUJA"],
      status: "ACTIVE",
      createdBy: superAdmin.id,
    });

    committeeA = { id: commADoc._id.toString(), slug: commADoc.slug, name: commADoc.name };
    committeeB = { id: commBDoc._id.toString(), slug: commBDoc.slug, name: commBDoc.name };

    // Set membership
    await CommitteeMembership.create({
      userId: commAdminA.id,
      committeeId: committeeA.id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
    });

    // Populate Committee A records
    await Donation.create([
      {
        committeeId: committeeA.id,
        amountPaise: 500000, // 5,000 INR
        currency: "INR",
        status: "VERIFIED",
        paymentMethod: "CASH",
        purpose: "Pooja Fund",
        donorName: "Donor A1",
        recordedBy: commAdminA.id,
        verifiedBy: commAdminA.id,
        verifiedAt: new Date(),
        receiptNumber: "P10-REC-001",
      },
      {
        committeeId: committeeA.id,
        amountPaise: 200000, // 2,000 INR
        currency: "INR",
        status: "PENDING_VERIFICATION",
        paymentMethod: "BANK_TRANSFER",
        purpose: "Bhog Contribution",
        donorName: "Donor A2",
        recordedBy: commAdminA.id,
      },
      {
        committeeId: committeeA.id,
        amountPaise: 100000, // 1,000 INR
        currency: "INR",
        status: "REFUNDED",
        paymentMethod: "RAZORPAY_ONLINE",
        purpose: "Wrong amount",
        donorName: "Donor A3",
        recordedBy: commAdminA.id,
      },
      {
        committeeId: committeeA.id,
        amountPaise: 50000, // 500 INR
        currency: "INR",
        status: "CANCELLED",
        paymentMethod: "CASH",
        purpose: "Duplicate entry",
        donorName: "Donor A4",
        recordedBy: commAdminA.id,
      },
    ]);

    await Expense.create([
      {
        committeeId: committeeA.id,
        expenseReference: "P10-EXP-001",
        category: "DECORATION",
        description: "Pandal bamboo work",
        amountPaise: 150000, // 1,500 INR
        currency: "INR",
        paymentMethod: "CASH",
        recordedBy: commAdminA.id,
        status: "APPROVED",
        approvedBy: commAdminA.id,
      },
      {
        committeeId: committeeA.id,
        expenseReference: "P10-EXP-002",
        category: "PRASAD_AND_FOOD",
        description: "Fruits & Sweets",
        amountPaise: 60000, // 600 INR
        currency: "INR",
        paymentMethod: "CASH",
        recordedBy: commAdminA.id,
        status: "PENDING_APPROVAL",
      },
    ]);

    // Committee B records (to verify tenant isolation)
    await Donation.create({
      committeeId: committeeB.id,
      amountPaise: 900000, // 9,000 INR
      currency: "INR",
      status: "VERIFIED",
      paymentMethod: "CASH",
      purpose: "Beta Puja Fund",
      donorName: "Donor B1",
      recordedBy: superAdmin.id,
      verifiedBy: superAdmin.id,
      verifiedAt: new Date(),
      receiptNumber: "P10-REC-B1",
    });
  });

  after(async () => {
    try {
      if (mongoose.connection.readyState === 0) {
        await mongoose.connect(MONGODB_URI);
      }
      await User.deleteMany({ email: { $regex: /@p10test\.local$/i } });
      await Committee.deleteMany({ slug: { $regex: /^p10-/i } });
      await Donation.deleteMany({ committeeId: { $in: [committeeA?.id, committeeB?.id] } });
      await Expense.deleteMany({ committeeId: { $in: [committeeA?.id, committeeB?.id] } });
      await AuditLog.deleteMany({ "metadata.testRun": "p10" });
    } catch {
      // Teardown safety
    }
  });

  // --------------------------------------------------------------------------
  // Requirement 1 & 2: Committee Analytics & Tenant Isolation
  // --------------------------------------------------------------------------
});
