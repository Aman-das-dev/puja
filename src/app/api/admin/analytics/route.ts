import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireSuperAdmin, AuthError } from "@/lib/auth";
import { User } from "@/models/User";
import { Committee } from "@/models/Committee";
import { CommitteeMembership } from "@/models/CommitteeMembership";
import { Event } from "@/models/Event";
import { Donation } from "@/models/Donation";
import { Expense } from "@/models/Expense";
import { AuditLog } from "@/models/AuditLog";
import { formatCurrencyPaise } from "@/lib/validation/finance";
import type { PlatformAnalyticsData, ApiResponse } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

export async function GET() {
  try {
    await requireSuperAdmin();
    await connectToDatabase();

    const [
      totalUsers,
      activeUsers,
      suspendedUsers,
      pendingUsers,
      totalCommittees,
      activeCommittees,
      suspendedCommittees,
      totalMemberships,
      activeMemberships,
      totalEvents,
      publishedEvents,
      donationSums,
      expenseSums,
      recentAuditLogs,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ accountStatus: "ACTIVE" }),
      User.countDocuments({ accountStatus: "SUSPENDED" }),
      User.countDocuments({ accountStatus: "PENDING_EMAIL_VERIFICATION" }),
      Committee.countDocuments(),
      Committee.countDocuments({ status: "ACTIVE" }),
      Committee.countDocuments({ status: "SUSPENDED" }),
      CommitteeMembership.countDocuments().catch(() => 0),
      CommitteeMembership.countDocuments({ status: "ACTIVE" }).catch(() => 0),
      Event.countDocuments().catch(() => 0),
      Event.countDocuments({ status: "PUBLISHED" }).catch(() => 0),
      Donation.aggregate([
        { $match: { status: "VERIFIED" } },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).catch(() => []),
      Expense.aggregate([
        { $match: { status: "APPROVED" } },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).catch(() => []),
      AuditLog.find()
        .sort({ createdAt: -1 })
        .limit(15)
        .populate("userId", "email name")
        .populate("committeeId", "name slug")
        .lean()
        .catch(() => []),
    ]);

    const totalVerifiedDonationsPaise = donationSums[0]?.total || 0;
    const totalApprovedExpensesPaise = expenseSums[0]?.total || 0;

    const data: PlatformAnalyticsData = {
      users: {
        total: totalUsers,
        active: activeUsers,
        suspended: suspendedUsers,
        pendingVerification: pendingUsers,
      },
      committees: {
        total: totalCommittees,
        active: activeCommittees,
        suspended: suspendedCommittees,
      },
      memberships: {
        total: totalMemberships,
        active: activeMemberships,
      },
      events: {
        total: totalEvents,
        published: publishedEvents,
      },
      finances: {
        totalVerifiedDonationsPaise,
        totalApprovedExpensesPaise,
        formattedTotalDonations: formatCurrencyPaise(totalVerifiedDonationsPaise),
        formattedTotalExpenses: formatCurrencyPaise(totalApprovedExpensesPaise),
      },
      recentActivity: (
        recentAuditLogs as unknown as Array<{
          _id: { toString(): string };
          action: string;
          createdAt?: Date;
          userId?: { email?: string } | null;
          committeeId?: { name?: string } | null;
          metadata?: Record<string, unknown>;
        }>
      ).map((log) => ({
        id: log._id.toString(),
        action: log.action,
        timestamp: log.createdAt ? new Date(log.createdAt).toISOString() : new Date().toISOString(),
        userEmail: log.userId?.email,
        committeeName: log.committeeId?.name,
        metadata: log.metadata,
      })),
    };

    return NextResponse.json<ApiResponse<PlatformAnalyticsData>>({
      success: true,
      message: "Platform analytics retrieved successfully",
      data,
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json<ApiResponse>({ success: false, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json<ApiResponse>({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
