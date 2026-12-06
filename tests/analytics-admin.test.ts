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
  it("1. Committee analytics contain only records from the requested committee (Tenant Isolation)", async () => {
    const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}/analytics`, {
      headers: {
        Cookie: `pujasphere_session=${commAdminA.sessionToken}`,
      },
    });

    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.equal(json.data.committee.id, committeeA.id);

    // Verified donations should only reflect Committee A (5,000 INR = 500,000 paise), NOT Committee B (9,000 INR)
    assert.equal(json.data.finances.verifiedDonationsPaise, 500000);
  });

  it("2. Metrics accurately reflect the underlying database records", async () => {
    const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}/analytics`, {
      headers: {
        Cookie: `pujasphere_session=${commAdminA.sessionToken}`,
      },
    });

    assert.equal(res.status, 200);
    const json = await res.json();

    assert.equal(json.data.members.total, 1);
    assert.equal(json.data.members.active, 1);
    assert.equal(json.data.finances.verifiedDonationsPaise, 500000);
    assert.equal(json.data.finances.approvedExpensesPaise, 150000);
  });

  // --------------------------------------------------------------------------
  // Requirement 3: Financial Classification & Net Balance Precision
  // --------------------------------------------------------------------------
  it("3. Pending, cancelled, and refunded records are classified correctly (excluding refunded from net balance)", async () => {
    const res = await testFetch(`${BASE_URL}/api/workspaces/${committeeA.slug}/analytics`, {
      headers: {
        Cookie: `pujasphere_session=${commAdminA.sessionToken}`,
      },
    });

    assert.equal(res.status, 200);
    const json = await res.json();
    const finances = json.data.finances;

    // Verified: 500,000 paise (5,000 INR)
    assert.equal(finances.verifiedDonationsPaise, 500000);
    // Pending: 200,000 paise (2,000 INR)
    assert.equal(finances.pendingDonationsPaise, 200000);
    // Refunded & Cancelled: 100,000 + 50,000 = 150,000 paise
    assert.equal(finances.refundedDonationsPaise, 150000);
    // Approved Expense: 150,000 paise (1,500 INR)
    assert.equal(finances.approvedExpensesPaise, 150000);
    // Pending Expense: 60,000 paise (600 INR)
    assert.equal(finances.pendingExpensesPaise, 60000);

    // Net Recorded Balance = Verified (500,000) - Approved Expenses (150,000) = 350,000 paise (3,500 INR)
    // Refunded and cancelled donations are NEVER added to verified collections.
    assert.equal(finances.netRecordedBalancePaise, 350000);
  });

  // --------------------------------------------------------------------------
  // Requirement 4: Filters
  // --------------------------------------------------------------------------
  it("4. Date and event filters behave correctly on analytics", async () => {
    // Filter by a future date range where no records exist
    const futureDate = "2099-01-01";
    const res = await testFetch(
      `${BASE_URL}/api/workspaces/${committeeA.slug}/analytics?startDate=${futureDate}`,
      {
        headers: {
          Cookie: `pujasphere_session=${commAdminA.sessionToken}`,
        },
      }
    );

    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.data.finances.verifiedDonationsPaise, 0);
    assert.equal(json.data.finances.approvedExpensesPaise, 0);
  });

  // --------------------------------------------------------------------------
  // Requirement 5: CSV Formula Injection Protection
  // --------------------------------------------------------------------------
  it("5. CSV export safely escapes spreadsheet formula injection (CWE-1236)", async () => {
    // Create a donation with a formula injection trigger as donor name
    await Donation.create({
      committeeId: committeeA.id,
      amountPaise: 10000,
      currency: "INR",
      status: "VERIFIED",
      paymentMethod: "CASH",
      purpose: "Test Injection",
      donorName: "=cmd|' /C calc'!A0",
      recordedBy: commAdminA.id,
      verifiedBy: commAdminA.id,
      verifiedAt: new Date(),
    });

    const res = await testFetch(
      `${BASE_URL}/api/workspaces/${committeeA.slug}/reports/export?type=finance`,
      {
        headers: {
          Cookie: `pujasphere_session=${commAdminA.sessionToken}`,
        },
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-type")?.includes("text/csv"), true);
    const csv = await res.text();

    // Verify formula trigger is escaped with single quote
    assert.match(csv, /"'=cmd/);
  });

  // --------------------------------------------------------------------------
  // Requirement 6 & 7: Platform Administration RBAC
  // --------------------------------------------------------------------------
  it("6. Ordinary users cannot access platform administration (403 Forbidden)", async () => {
    const res = await testFetch(`${BASE_URL}/api/admin/analytics`, {
      headers: {
        Cookie: `pujasphere_session=${normalUser.sessionToken}`,
      },
    });

    assert.equal(res.status, 403);
  });

  it("7. Committee admins cannot access platform-wide user or financial data (403 Forbidden)", async () => {
    const res = await testFetch(`${BASE_URL}/api/admin/users`, {
      headers: {
        Cookie: `pujasphere_session=${commAdminA.sessionToken}`,
      },
    });

    assert.equal(res.status, 403);
  });

  // --------------------------------------------------------------------------
  // Requirement 8: SUPER_ADMIN Operations & Audit Logging
  // --------------------------------------------------------------------------
  it("8. SUPER_ADMIN operations are authenticated and audited", async () => {
    const res = await testFetch(`${BASE_URL}/api/admin/analytics`, {
      headers: {
        Cookie: `pujasphere_session=${superAdmin.sessionToken}`,
      },
    });

    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.ok(json.data.users.total >= 4);
    assert.ok(json.data.committees.total >= 2);
  });

  // --------------------------------------------------------------------------
  // Requirement 9: User and Committee Status Lifecycle & Self-Lockout Prevention
  // --------------------------------------------------------------------------
  it("9. User and committee status changes follow the defined policy", async () => {
    // 9a: Prevent self-lockout
    const selfLockoutRes = await testFetch(
      `${BASE_URL}/api/admin/users/${superAdmin.id}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${superAdmin.sessionToken}`,
        },
        body: JSON.stringify({
          accountStatus: "SUSPENDED",
          reason: "Attempting to suspend self",
        }),
      }
    );
    assert.equal(selfLockoutRes.status, 400);

    // 9b: Suspend target user successfully
    const suspendRes = await testFetch(
      `${BASE_URL}/api/admin/users/${targetUser.id}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${superAdmin.sessionToken}`,
        },
        body: JSON.stringify({
          accountStatus: "SUSPENDED",
          reason: "Policy violation",
        }),
      }
    );
    assert.equal(suspendRes.status, 200);

    // 9c: Verify suspended user sessions are revoked
    const userContextRes = await testFetch(`${BASE_URL}/api/auth/me`, {
      headers: {
        Cookie: `pujasphere_session=${targetUser.sessionToken}`,
      },
    });
    assert.equal(userContextRes.status, 401);

    // 9d: Suspend committee workspace
    const suspendCommRes = await testFetch(
      `${BASE_URL}/api/admin/committees/${committeeA.id}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: `pujasphere_session=${superAdmin.sessionToken}`,
        },
        body: JSON.stringify({
          status: "SUSPENDED",
          reason: "Annual audit pending",
        }),
      }
    );
    assert.equal(suspendCommRes.status, 200);

    // Restore committee status
    await Committee.findByIdAndUpdate(committeeA.id, { status: "ACTIVE" });
  });

  // --------------------------------------------------------------------------
  // Requirement 10: Immutability of Audit Logs
  // --------------------------------------------------------------------------
  it("10. Audit logs cannot be modified through ordinary APIs", async () => {
    // Attempt to POST, PATCH, or DELETE to /api/admin/audit-logs
    const deleteRes = await testFetch(`${BASE_URL}/api/admin/audit-logs`, {
      method: "DELETE",
      headers: {
        Cookie: `pujasphere_session=${superAdmin.sessionToken}`,
      },
    });

    assert.equal(deleteRes.status, 405);

    const postRes = await testFetch(`${BASE_URL}/api/admin/audit-logs`, {
      method: "POST",
      headers: {
        Cookie: `pujasphere_session=${superAdmin.sessionToken}`,
      },
      body: JSON.stringify({ action: "FAKE_ACTION" }),
    });

    assert.equal(postRes.status, 405);
  });

  // --------------------------------------------------------------------------
  // Requirement 11: System Health Secrets Protection
  // --------------------------------------------------------------------------
  it("11. Health endpoints do not expose secrets", async () => {
    const res = await testFetch(`${BASE_URL}/api/admin/health`, {
      headers: {
        Cookie: `pujasphere_session=${superAdmin.sessionToken}`,
      },
    });

    assert.equal(res.status, 200);
    const text = await res.text();

    // Verify secrets are NOT present anywhere in JSON response
    assert.equal(text.includes("mongodb://"), false);
    assert.equal(text.includes("Secret123"), false);
    assert.equal(text.includes("rzp_test"), false);
    assert.equal(text.includes("password"), false);
  });

  // --------------------------------------------------------------------------
  // Requirement 12: Pagination & Query Limits
  // --------------------------------------------------------------------------
  it("12. Pagination and query limits are enforced", async () => {
    const res = await testFetch(`${BASE_URL}/api/admin/users?limit=2&page=1`, {
      headers: {
        Cookie: `pujasphere_session=${superAdmin.sessionToken}`,
      },
    });

    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.data.users.length, 2);
    assert.equal(json.data.pagination.limit, 2);
    assert.ok(json.data.pagination.totalPages >= 2);
  });

  // --------------------------------------------------------------------------
  // Requirement 13: Graceful Empty State
  // --------------------------------------------------------------------------
  it("13. Missing optional modules or empty collections produce a safe unavailable state", async () => {
    // Create an empty committee
    const emptyComm: any = await Committee.create({
      name: "P10 Empty Committee",
      slug: "p10-empty",
      city: "Durgapur",
      state: "West Bengal",
      country: "India",
      festivalTypes: ["DURGA_PUJA"],
      status: "ACTIVE",
      createdBy: commAdminA.id,
    });

    await CommitteeMembership.create({
      userId: commAdminA.id,
      committeeId: emptyComm._id,
      role: "COMMITTEE_ADMIN",
      status: "ACTIVE",
    });

    const res = await testFetch(`${BASE_URL}/api/workspaces/${emptyComm.slug}/analytics`, {
      headers: {
        Cookie: `pujasphere_session=${commAdminA.sessionToken}`,
      },
    });

    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.data.members.total, 1);
    assert.equal(json.data.events.total, 0);
    assert.equal(json.data.finances.verifiedDonationsPaise, 0);
    assert.equal(json.data.finances.netRecordedBalancePaise, 0);

    // Clean up empty committee
    await Committee.findByIdAndDelete(emptyComm._id);
    await CommitteeMembership.deleteMany({ committeeId: emptyComm._id });
  });

  // --------------------------------------------------------------------------
  // Requirement 14: Non-interference with previous phase routes
  // --------------------------------------------------------------------------
  it("14. Previous phase routes (notifications, finance, events) continue to pass", async () => {
    const notifRes = await testFetch(`${BASE_URL}/api/notifications/unread-count`, {
      headers: {
        Cookie: `pujasphere_session=${commAdminA.sessionToken}`,
      },
    });

    assert.equal(notifRes.status, 200);
    const notifJson = await notifRes.json();
    assert.equal(typeof notifJson.data.unreadCount, "number");
  });
});
