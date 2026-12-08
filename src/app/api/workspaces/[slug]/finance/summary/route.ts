import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireFinanceManager } from "@/lib/auth/finance-auth";
import { Donation, Expense, Event } from "@/models";
import { formatCurrencyPaise } from "@/lib/validation/finance";
import type { ApiResponse, FinanceSummary, PaymentMethod, ExpenseCategory } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

/**
 * GET /api/workspaces/[slug]/finance/summary
 * Computes exact integer-based financial summaries for the committee.
 * Excludes pending/rejected donations from verified income.
 * Excludes pending/rejected expenses from approved expenditure.
 * Excludes cancelled and refunded donations from collections.
 */
export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug } = await params;
    const { committee } = await requireFinanceManager(slug);

    const { searchParams } = new URL(request.url);
    const eventId = searchParams.get("eventId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    await connectToDatabase();

    const donationFilter: Record<string, unknown> = {
      committeeId: committee._id,
    };
    const expenseFilter: Record<string, unknown> = {
      committeeId: committee._id,
    };

    if (eventId) {
      donationFilter.eventId = eventId;
      expenseFilter.eventId = eventId;
    }

    if (startDate || endDate) {
      const dateQuery: Record<string, unknown> = {};
      if (startDate) dateQuery.$gte = new Date(startDate);
      if (endDate) dateQuery.$lte = new Date(endDate);
      donationFilter.donationDate = dateQuery;
      expenseFilter.expenseDate = dateQuery;
    }

    // Run parallel aggregation pipelines
    const [
      donationAgg,
      expenseAgg,
      paymentMethodAgg,
      eventDonationAgg,
      expenseCategoryAgg,
      eventDocs,
    ] = await Promise.all([
      // Donation aggregation by status
      Donation.aggregate([
        { $match: donationFilter },
        {
          $group: {
            _id: "$status",
            totalPaise: { $sum: "$amountPaise" },
            count: { $sum: 1 },
          },
        },
      ]),

      // Expense aggregation by status
      Expense.aggregate([
        { $match: expenseFilter },
        {
          $group: {
            _id: "$status",
            totalPaise: { $sum: "$amountPaise" },
            count: { $sum: 1 },
          },
        },
      ]),

      // Verified collections grouped by payment method
      Donation.aggregate([
        { $match: { ...donationFilter, status: "VERIFIED" } },
        {
          $group: {
            _id: "$paymentMethod",
            totalPaise: { $sum: "$amountPaise" },
            count: { $sum: 1 },
          },
        },
      ]),

      // Verified donations grouped by event
      Donation.aggregate([
        { $match: { ...donationFilter, status: "VERIFIED" } },
        {
          $group: {
            _id: "$eventId",
            totalPaise: { $sum: "$amountPaise" },
            count: { $sum: 1 },
          },
        },
      ]),

      // Approved expenses grouped by category
      Expense.aggregate([
        { $match: { ...expenseFilter, status: "APPROVED" } },
        {
          $group: {
            _id: "$category",
            totalPaise: { $sum: "$amountPaise" },
            count: { $sum: 1 },
          },
        },
      ]),

      // Fetch all event titles for mapping
      Event.find({ committeeId: committee._id }).select("title").lean(),
    ]);

    const eventTitleMap = new Map<string, string>();
    for (const ev of eventDocs) {
      eventTitleMap.set(ev._id.toString(), ev.title);
    }

    // Calculate precision totals
    let totalVerifiedDonationsPaise = 0;
    let pendingDonationsPaise = 0;
    let totalDonationCount = 0;

    for (const group of donationAgg) {
      totalDonationCount += group.count;
      if (group._id === "VERIFIED") {
        totalVerifiedDonationsPaise = group.totalPaise;
      } else if (group._id === "PENDING_VERIFICATION") {
        pendingDonationsPaise = group.totalPaise;
      }
    }

    let totalApprovedExpensesPaise = 0;
    let pendingExpensesPaise = 0;
    let totalExpenseCount = 0;

    for (const group of expenseAgg) {
      totalExpenseCount += group.count;
      if (group._id === "APPROVED") {
        totalApprovedExpensesPaise = group.totalPaise;
      } else if (group._id === "PENDING_APPROVAL") {
        pendingExpensesPaise = group.totalPaise;
      }
    }

    const netVerifiedBalancePaise =
      totalVerifiedDonationsPaise - totalApprovedExpensesPaise;

    const collectionsByPaymentMethod = paymentMethodAgg.map((item) => ({
      method: item._id as PaymentMethod,
      amountPaise: item.totalPaise,
      count: item.count,
      formattedAmount: formatCurrencyPaise(item.totalPaise, "INR"),
    }));

    const donationsByEvent = eventDonationAgg.map((item) => {
      const evId = item._id ? item._id.toString() : undefined;
      const title = evId ? eventTitleMap.get(evId) || "General Puja Fund" : "General Fund";
      return {
        eventId: evId,
        eventTitle: title,
        amountPaise: item.totalPaise,
        count: item.count,
        formattedAmount: formatCurrencyPaise(item.totalPaise, "INR"),
      };
    });

    const expensesByCategory = expenseCategoryAgg.map((item) => ({
      category: item._id as ExpenseCategory,
      amountPaise: item.totalPaise,
      count: item.count,
      formattedAmount: formatCurrencyPaise(item.totalPaise, "INR"),
    }));

    const summary: FinanceSummary = {
      currency: "INR",
      totalVerifiedDonationsPaise,
      totalVerifiedDonationsFormatted: formatCurrencyPaise(
        totalVerifiedDonationsPaise,
        "INR"
      ),
      pendingDonationsPaise,
      pendingDonationsFormatted: formatCurrencyPaise(pendingDonationsPaise, "INR"),
      totalApprovedExpensesPaise,
      totalApprovedExpensesFormatted: formatCurrencyPaise(
        totalApprovedExpensesPaise,
        "INR"
      ),
      pendingExpensesPaise,
      pendingExpensesFormatted: formatCurrencyPaise(pendingExpensesPaise, "INR"),
      netVerifiedBalancePaise,
      netVerifiedBalanceFormatted: formatCurrencyPaise(
        netVerifiedBalancePaise,
        "INR"
      ),
      donationCount: totalDonationCount,
      expenseCount: totalExpenseCount,
      collectionsByPaymentMethod,
      donationsByEvent,
      expensesByCategory,
      calculationDisclaimer:
        "Calculation Policy: The Net Verified Balance reflects verified donations minus approved committee expenses recorded in this application. Pending, cancelled, and rejected transactions are segregated and not treated as verified collections.",
    };

    return NextResponse.json<ApiResponse<FinanceSummary>>({
      success: true,
      message: "Financial summary generated successfully",
      data: summary,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("GET /api/workspaces/[slug]/finance/summary error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to generate financial summary" },
      { status: 500 }
    );
  }
}
