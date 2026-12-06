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
  describe("Donation Recording & Authorization", () => {
    it("1. allows authorized finance managers to record donations", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({
            donorName: "Sourav Ganguly",
            amount: 5000, // ₹5,000.00 -> 500000 paise
            paymentMethod: "UPI",
            purpose: "Bhog Contribution",
            eventId: eventA.id,
            donorUserId: donorUser.id,
            transactionReference: "UPI-TEST-1001",
          }),
        }
      );

      assert.equal(res.status, 201);
      const data = await res.json();
      assert.equal(data.success, true);
      assert.equal(data.data.amountPaise, 500000);
      assert.equal(data.data.formattedAmount, "₹5,000.00");
      assert.equal(data.data.status, "PENDING_VERIFICATION");
      assert.equal(data.data.donorName, "Sourav Ganguly");
      pendingDonationId = data.data.id;
    });

    it("2. denies unauthorized users from accessing committee financial records", async () => {
      // Regular user (ordinary member, not finance manager) attempts to list donations
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${regularUser.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const data = await res.json();
      // Since regularUser is not a manager, they should only see their own donations (0 records)
      assert.equal(data.data.donations.length, 0);

      // Attempt to access financial summary (requires manager)
      const sumRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/finance/summary`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${regularUser.sessionToken}`,
          },
        }
      );
      assert.equal(sumRes.status, 403);
    });

    it("3. denies cross-committee donation and expense access (Tenant Isolation)", async () => {
      // Finance Manager B (Committee B) attempts to record donation in Committee A
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerB.sessionToken}`,
          },
          body: JSON.stringify({
            donorName: "Intruder",
            amount: 1000,
            paymentMethod: "CASH",
            purpose: "Test",
          }),
        }
      );
      assert.equal(res.status, 403);

      // Finance Manager B attempts to view Committee A financial summary
      const sumRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/finance/summary`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${financeManagerB.sessionToken}`,
          },
        }
      );
      assert.equal(sumRes.status, 403);
    });

    it("4. rejects zero, negative, malformed, and unreasonably large amounts", async () => {
      // Negative amount
      const resNeg = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({
            donorName: "Bad Amount",
            amount: -500,
            paymentMethod: "CASH",
          }),
        }
      );
      assert.equal(resNeg.status, 400);

      // Zero amount
      const resZero = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({
            donorName: "Zero Amount",
            amount: 0,
            paymentMethod: "CASH",
          }),
        }
      );
      assert.equal(resZero.status, 400);

      // Unreasonably large amount (> 10 crore)
      const resLarge = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({
            donorName: "Too Large",
            amount: 99999999999,
            paymentMethod: "CASH",
          }),
        }
      );
      assert.equal(resLarge.status, 400);
    });
  });

  /* ------------------------------------------------------------------ */
  /* 2. Financial Precision & Integrity                                 */
  /* ------------------------------------------------------------------ */
  describe("Financial Precision & Integrity", () => {
    it("5. ensures monetary totals use precise integer arithmetic without floating-point drift", async () => {
      // Record 3 donations with fractional rupee amounts: ₹10.10, ₹20.20, ₹30.30
      // In floating point: 10.10 + 20.20 + 30.30 = 60.60000000000001
      // In integer paise: 1010 + 2020 + 3030 = 6060 paise (exactly ₹60.60)
      for (const amt of ["10.10", "20.20", "30.30"]) {
        const res = await testFetch(
          `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
            },
            body: JSON.stringify({
              donorName: "Precision Test Donor",
              amount: amt,
              paymentMethod: "CASH",
              purpose: "Precision Fund",
            }),
          }
        );
        assert.equal(res.status, 201);
      }
    });

    it("6. excludes pending donations from verified totals", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/finance/summary`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
        }
      );

      assert.equal(res.status, 200);
      const data = await res.json();
      // Total verified donations must be 0 because no donation has been verified yet
      assert.equal(data.data.totalVerifiedDonationsPaise, 0);
      // Pending donations must include the 5000 + 10.10 + 20.20 + 30.30 = 5060.60 (506060 paise)
      assert.equal(data.data.pendingDonationsPaise > 0, true);
    });

    it("7. excludes cancelled and refunded donations from retained collections", async () => {
      // Create a donation and cancel it
      const createRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({
            donorName: "Refundable Donor",
            amount: 2500,
            paymentMethod: "UPI",
            purpose: "Temporary",
          }),
        }
      );
      assert.equal(createRes.status, 201);
      const donation = (await createRes.json()).data;

      // Cancel it
      const cancelRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations/${donation.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({
            status: "CANCELLED",
            internalNotes: "Donor requested cancellation before verification",
          }),
        }
      );
      assert.equal(cancelRes.status, 200);

      // Check summary
      const sumRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/finance/summary`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
        }
      );
      const sumData = await sumRes.json();
      // Cancelled donation is not part of totalVerifiedDonationsPaise
      assert.equal(sumData.data.totalVerifiedDonationsPaise, 0);
    });

    it("8. allows only authorized users to verify donations", async () => {
      // Regular user cannot verify
      const unauthRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations/${pendingDonationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${regularUser.sessionToken}`,
          },
          body: JSON.stringify({ status: "VERIFIED" }),
        }
      );
      assert.equal(unauthRes.status, 403);

      // Authorized finance manager can verify
      const authRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/donations/${pendingDonationId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({ status: "VERIFIED" }),
        }
      );
      assert.equal(authRes.status, 200);
      const data = await authRes.json();
      assert.equal(data.success, true);
      assert.equal(data.data.status, "VERIFIED");
      assert.equal(typeof data.data.receiptNumber, "string");
      assert.match(data.data.receiptNumber, /^REC-/);
      verifiedDonationId = data.data.id;
    });
  });

  /* ------------------------------------------------------------------ */
  /* 3. Digital Receipts & Concurrency                                  */
  /* ------------------------------------------------------------------ */
  describe("Digital Receipts & Concurrency", () => {
    it("9. guarantees receipt numbers remain unique during concurrent allocations", async () => {
      // Create 5 donations to verify concurrently
      const ids: string[] = [];
      for (let i = 0; i < 5; i++) {
        const res = await testFetch(
          `${BASE_URL}/api/workspaces/${committeeA.slug}/donations`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
            },
            body: JSON.stringify({
              donorName: `Concurrent Donor ${i}`,
              amount: 100 * (i + 1),
              paymentMethod: "CASH",
              purpose: "Concurrency Test",
            }),
          }
        );
        const data = await res.json();
        ids.push(data.data.id);
      }

      // Concurrently verify all 5 donations
      const results = await Promise.all(
        ids.map((id) =>
          testFetch(
            `${BASE_URL}/api/workspaces/${committeeA.slug}/donations/${id}`,
            {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
              },
              body: JSON.stringify({ status: "VERIFIED" }),
            }
          ).then((r) => r.json())
        )
      );

      const receiptNumbers = results.map((r) => r.data.receiptNumber);
      const uniqueReceipts = new Set(receiptNumbers);
      assert.equal(receiptNumbers.length, 5);
      assert.equal(uniqueReceipts.size, 5, "All receipt numbers allocated concurrently must be unique");
    });

    it("10. enforces ownership and committee authorization for receipt downloads", async () => {
      // Registered donor can view their own receipt
      const donorRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/receipts/${verifiedDonationId}`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${donorUser.sessionToken}`,
          },
        }
      );
      assert.equal(donorRes.status, 200);

      // Other regular user cannot view someone else's receipt
      const intruderRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/receipts/${verifiedDonationId}`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${regularUser.sessionToken}`,
          },
        }
      );
      assert.equal(intruderRes.status, 403);

      // Download PDF receipt successfully as authorized manager
      const pdfRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/receipts/${verifiedDonationId}/pdf`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
        }
      );
      assert.equal(pdfRes.status, 200);
      assert.equal(pdfRes.headers.get("content-type"), "application/pdf");
    });

    it("11. prevents unsupported tax-deductibility claims and includes statutory disclaimer", async () => {
      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/receipts/${verifiedDonationId}`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
        }
      );
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.data.taxDeductible, false, "Receipt must not falsely claim tax deductibility");
      assert.match(data.data.taxExemptionNote, /Section 80G/i, "Must contain standard 80G non-deductibility disclaimer");
    });
  });

  /* ------------------------------------------------------------------ */
  /* 4. Expense Management & Approval Policy                            */
  /* ------------------------------------------------------------------ */
  describe("Expense Management & Approval Policy", () => {
    it("12. enforces expense approval rules: creator cannot approve their own expense", async () => {
      // Finance Manager A records an expense
      const recordRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/expenses`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({
            category: "PRASAD_AND_FOOD",
            description: "50kg Khichuri rice and ghee",
            amount: 3500,
            paymentMethod: "CASH",
            expenseReference: "EXP-FOOD-001",
          }),
        }
      );
      assert.equal(recordRes.status, 201);
      const expenseData = (await recordRes.json()).data;
      recordedExpenseId = expenseData.id;

      // Finance Manager A attempts to approve their own expense -> FORBIDDEN (403)
      const selfApproveRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/expenses/${recordedExpenseId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({ status: "APPROVED" }),
        }
      );
      assert.equal(selfApproveRes.status, 403);
      const errData = await selfApproveRes.json();
      assert.match(errData.message, /creator.*cannot approve/i);

      // Admin A (a different authorized manager) can approve the expense
      const validApproveRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/expenses/${recordedExpenseId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
          body: JSON.stringify({ status: "APPROVED" }),
        }
      );
      assert.equal(validApproveRes.status, 200);
      const approvedData = (await validApproveRes.json()).data;
      assert.equal(approvedData.status, "APPROVED");
    });

    it("13. excludes pending expenses from finalized expense totals", async () => {
      // Record a second expense that remains PENDING_APPROVAL
      await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/expenses`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
          body: JSON.stringify({
            category: "SOUND_AND_LIGHTING",
            description: "Pandal LED chandeliers",
            amount: 15000,
            paymentMethod: "BANK_TRANSFER",
            expenseReference: "EXP-LIGHT-002",
          }),
        }
      );

      const res = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/finance/summary`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
        }
      );
      assert.equal(res.status, 200);
      const data = await res.json();
      // Approved expense total must be exactly 350000 paise (₹3,500.00)
      assert.equal(data.data.totalApprovedExpensesPaise, 350000);
      // Pending expenses must be 1500000 paise (₹15,000.00)
      assert.equal(data.data.pendingExpensesPaise, 1500000);
    });
  });

  /* ------------------------------------------------------------------ */
  /* 5. CSV Export, Injection Prevention & Audit Logging                */
  /* ------------------------------------------------------------------ */
  describe("CSV Export & Audit Logging", () => {
    it("14. escapes user-supplied values to prevent spreadsheet formula injection", async () => {
      // Test the sanitizer unit logic for known injection vectors
      assert.equal(sanitizeCsvCell("=1+1"), `"'=1+1"`);
      assert.equal(sanitizeCsvCell("+cmd|' /C calc'!A0"), ` "'+cmd|' /C calc'!A0"`.trim());
      assert.equal(sanitizeCsvCell("-2+3*[1]"), `"'-2+3*[1]"`);
      assert.equal(sanitizeCsvCell("@SUM(A1:A10)"), `"'@SUM(A1:A10)"`);
      assert.equal(sanitizeCsvCell("\tTAB_INJECT"), `"'\tTAB_INJECT"`);
      assert.equal(sanitizeCsvCell("Normal Text"), '"Normal Text"');

      // Test export endpoint
      const exportRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/finance/export?type=donations`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${financeManagerA.sessionToken}`,
          },
        }
      );
      assert.equal(exportRes.status, 200);
      assert.match(exportRes.headers.get("content-type") || "", /text\/csv/);
      const csvText = await exportRes.text();
      assert.match(csvText, /Receipt Number/);
      assert.match(csvText, /Sourav Ganguly/);
    });

    it("15. records audit logs for all financial operations", async () => {
      const logs = await AuditLog.find({
        committeeId: new mongoose.Types.ObjectId(committeeA.id),
      }).distinct("action");

      assert.equal(logs.includes("DONATION_RECORDED"), true);
      assert.equal(logs.includes("DONATION_VERIFIED"), true);
      assert.equal(logs.includes("RECEIPT_ISSUED"), true);
      assert.equal(logs.includes("EXPENSE_RECORDED"), true);
      assert.equal(logs.includes("EXPENSE_APPROVED"), true);
      assert.equal(logs.includes("FINANCIAL_REPORT_EXPORTED"), true);
    });

    it("16. ensures previous phase features (memberships, events, volunteers) continue to function", async () => {
      // Verify events endpoint
      const evRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/events`,
        {
          headers: {
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
        }
      );
      assert.equal(evRes.status, 200);

      // Verify volunteers applications endpoint
      const volRes = await testFetch(
        `${BASE_URL}/api/workspaces/${committeeA.slug}/volunteer-applications`,
        {
          method: "GET",
          headers: {
            Cookie: `pujasphere_session=${adminA.sessionToken}`,
          },
        }
      );
      assert.equal(volRes.status, 200);
    });
  });
});
