import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { requireCommitteeMembership } from "@/lib/auth/committee-auth";
import { AuthError } from "@/lib/auth";
import {
  CommitteeMembership,
  MembershipApplication,
  VolunteerApplication,
  Shift,
  ShiftAttendance,
  Event,
  Donation,
  Expense,
  AuditLog,
} from "@/models";
import { formatCurrencyPaise } from "@/lib/validation/finance";
import { committeeAnalyticsQuerySchema } from "@/lib/validation/analytics";
import type { CommitteeAnalyticsData, ApiResponse } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const { committee } = await requireCommitteeMembership(slug);

    await connectToDatabase();

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = committeeAnalyticsQuerySchema.safeParse(searchParams);

    const committeeId = committee._id;
    const now = new Date();

    // Optional date / event filter for financial & event metrics
    const dateFilter: Record<string, unknown> = {};
    if (parsed.success && (parsed.data.startDate || parsed.data.endDate)) {
      const range: Record<string, Date> = {};
      if (parsed.data.startDate) {
        const d = new Date(parsed.data.startDate);
        if (!isNaN(d.getTime())) range.$gte = d;
      }
      if (parsed.data.endDate) {
        const d = new Date(parsed.data.endDate);
        if (!isNaN(d.getTime())) range.$lte = d;
      }
      if (Object.keys(range).length > 0) {
        dateFilter.createdAt = range;
      }
    }

    const eventFilter: Record<string, unknown> = {};
    if (parsed.success && parsed.data.eventId) {
      if (mongoose.Types.ObjectId.isValid(parsed.data.eventId)) {
        eventFilter.eventId = new mongoose.Types.ObjectId(parsed.data.eventId);
      }
    }

    const [
      totalMembers,
      activeMembers,
      pendingMemberships,
      approvedVolunteers,
      totalShifts,
      completedShifts,
      attendedAssignments,
      totalEvents,
      upcomingEvents,
      completedEvents,
      cancelledEvents,
      verifiedDonationsAgg,
      pendingDonationsAgg,
      refundedDonationsAgg,
      approvedExpensesAgg,
      pendingExpensesAgg,
      recentLogs,
    ] = await Promise.all([
      CommitteeMembership.countDocuments({ committeeId }),
      CommitteeMembership.countDocuments({ committeeId, status: "ACTIVE" }),
      MembershipApplication.countDocuments({ committeeId, status: "PENDING" }).catch(() => 0),
      VolunteerApplication.countDocuments({ committeeId, status: "APPROVED" }).catch(() => 0),
      Shift.countDocuments({ committeeId }).catch(() => 0),
      Shift.countDocuments({ committeeId, status: "COMPLETED" }).catch(() => 0),
      ShiftAttendance.countDocuments({ committeeId, status: "ATTENDED" }).catch(() => 0),
      Event.countDocuments({ committeeId }).catch(() => 0),
      Event.countDocuments({
        committeeId,
        status: "PUBLISHED",
        startDate: { $gte: now },
      }).catch(() => 0),
      Event.countDocuments({ committeeId, status: "COMPLETED" }).catch(() => 0),
      Event.countDocuments({ committeeId, status: "CANCELLED" }).catch(() => 0),
      Donation.aggregate([
        {
          $match: {
            committeeId,
            status: "VERIFIED",
            ...dateFilter,
            ...eventFilter,
          },
        },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).catch(() => []),
      Donation.aggregate([
        {
          $match: {
            committeeId,
            status: { $in: ["PENDING", "PENDING_VERIFICATION"] },
            ...dateFilter,
            ...eventFilter,
          },
        },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).catch(() => []),
      Donation.aggregate([
        {
          $match: {
            committeeId,
            status: { $in: ["REFUNDED", "CANCELLED"] },
            ...dateFilter,
            ...eventFilter,
          },
        },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).catch(() => []),
      Expense.aggregate([
        {
          $match: {
            committeeId,
            status: "APPROVED",
            ...dateFilter,
            ...eventFilter,
          },
        },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).catch(() => []),
      Expense.aggregate([
        {
          $match: {
            committeeId,
            status: { $in: ["PENDING", "PENDING_APPROVAL"] },
            ...dateFilter,
            ...eventFilter,
          },
        },
        { $group: { _id: null, total: { $sum: "$amountPaise" } } },
      ]).catch(() => []),
      AuditLog.find({ committeeId })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate("userId", "name email")
        .lean()
        .catch(() => []),
    ]);

    const verifiedDonationsPaise = verifiedDonationsAgg[0]?.total || 0;
    const pendingDonationsPaise = pendingDonationsAgg[0]?.total || 0;
    const refundedDonationsPaise = refundedDonationsAgg[0]?.total || 0;
    const approvedExpensesPaise = approvedExpensesAgg[0]?.total || 0;
    const pendingExpensesPaise = pendingExpensesAgg[0]?.total || 0;

    // Strict Net Recorded Balance formula: verified donations minus approved expenses.
    // Refunded and cancelled donations are explicitly excluded from verified collections.
    const netRecordedBalancePaise = verifiedDonationsPaise - approvedExpensesPaise;

    const data: CommitteeAnalyticsData = {
      committee: {
        id: committee._id.toString(),
        name: committee.name,
        slug: committee.slug,
      },
      members: {
        total: totalMembers,
        active: activeMembers,
        pending: pendingMemberships,
      },
      volunteers: {
        approvedVolunteers,
        totalShifts,
        completedShifts,
        attendedAssignments,
      },
      events: {
        total: totalEvents,
        upcoming: upcomingEvents,
        completed: completedEvents,
        cancelled: cancelledEvents,
      },
      finances: {
        verifiedDonationsPaise,
        pendingDonationsPaise,
        refundedDonationsPaise,
        approvedExpensesPaise,
        pendingExpensesPaise,
        netRecordedBalancePaise,
        formattedVerifiedDonations: formatCurrencyPaise(verifiedDonationsPaise),
        formattedPendingDonations: formatCurrencyPaise(pendingDonationsPaise),
        formattedApprovedExpenses: formatCurrencyPaise(approvedExpensesPaise),
        formattedPendingExpenses: formatCurrencyPaise(pendingExpensesPaise),
        formattedNetBalance: formatCurrencyPaise(netRecordedBalancePaise),
        isFinancialModuleActive: true,
      },
      recentActivity: (
        recentLogs as unknown as Array<{
          _id: { toString(): string };
          action: string;
          userId?: { name?: string; email?: string } | null;
          createdAt?: Date;
          metadata?: Record<string, unknown>;
        }>
      ).map((log) => ({
        id: log._id.toString(),
        action: log.action,
        actorName: log.userId?.name,
        actorEmail: log.userId?.email,
        timestamp: log.createdAt ? new Date(log.createdAt).toISOString() : new Date().toISOString(),
        metadata: log.metadata,
      })),
    };

    return NextResponse.json<ApiResponse<CommitteeAnalyticsData>>({
      success: true,
      message: "Committee analytics retrieved successfully",
      data,
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json<ApiResponse>({ success: false, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json<ApiResponse>({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
