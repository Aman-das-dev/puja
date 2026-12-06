import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireFinanceManager } from "@/lib/auth/finance-auth";
import { Donation, Expense, AuditLog } from "@/models";
import type { ApiResponse } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

import { sanitizeCsvCell } from "@/lib/finance/finance-sanitize";

/**
 * GET /api/workspaces/[slug]/finance/export
 * Exports committee donations or expenses as a safe CSV file.
 * Authorized for FINANCE_MANAGER and COMMITTEE_ADMIN.
 * Prevents formula injection attacks and logs an audit trail.
 */
export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug } = await params;
    const { user, committee } = await requireFinanceManager(slug);

    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "donations"; // "donations" | "expenses"

    await connectToDatabase();

    let csvContent = "";
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");

    if (type === "expenses") {
      const expenses = await Expense.find({ committeeId: committee._id })
        .sort({ expenseDate: -1 })
        .populate("eventId", "title")
        .populate("recordedBy", "name")
        .populate("approvedBy", "name")
        .lean();

      const headers = [
        "Expense Reference",
        "Date",
        "Category",
        "Description",
        "Amount (INR)",
        "Payment Mode",
        "Status",
        "Event",
        "Recorded By",
        "Approved By",
        "Document Ref",
      ];

      const rows = expenses.map((e: any) => [
        sanitizeCsvCell(e.expenseReference),
        sanitizeCsvCell(e.expenseDate ? new Date(e.expenseDate).toLocaleDateString("en-IN") : ""),
        sanitizeCsvCell(e.category),
        sanitizeCsvCell(e.description),
        sanitizeCsvCell((e.amountPaise / 100).toFixed(2)),
        sanitizeCsvCell(e.paymentMethod),
        sanitizeCsvCell(e.status),
        sanitizeCsvCell(e.eventId?.title || "General"),
        sanitizeCsvCell(e.recordedBy?.name || ""),
        sanitizeCsvCell(e.approvedBy?.name || ""),
        sanitizeCsvCell(e.documentReference || ""),
      ]);

      csvContent = [
        headers.map((h) => sanitizeCsvCell(h)).join(","),
        ...rows.map((r) => r.join(",")),
      ].join("\r\n");
    } else {
      // Default: donations
      const donations = await Donation.find({ committeeId: committee._id })
        .sort({ donationDate: -1 })
        .populate("eventId", "title")
        .populate("recordedBy", "name")
        .populate("verifiedBy", "name")
        .lean();

      const headers = [
        "Receipt Number",
        "Donation Date",
        "Donor Name",
        "Amount (INR)",
        "Payment Mode",
        "Purpose",
        "Status",
        "Transaction Ref",
        "Event",
        "Recorded By",
        "Verified By",
      ];

      const rows = donations.map((d: any) => [
        sanitizeCsvCell(d.receiptNumber || ""),
        sanitizeCsvCell(d.donationDate ? new Date(d.donationDate).toLocaleDateString("en-IN") : ""),
        sanitizeCsvCell(d.isAnonymous ? "Anonymous Donor" : (d.donorName || "Anonymous Donor")),
        sanitizeCsvCell((d.amountPaise / 100).toFixed(2)),
        sanitizeCsvCell(d.paymentMethod),
        sanitizeCsvCell(d.purpose),
        sanitizeCsvCell(d.status),
        sanitizeCsvCell(d.transactionReference || ""),
        sanitizeCsvCell(d.eventId?.title || "General Fund"),
        sanitizeCsvCell(d.recordedBy?.name || ""),
        sanitizeCsvCell(d.verifiedBy?.name || ""),
      ]);

      csvContent = [
        headers.map((h) => sanitizeCsvCell(h)).join(","),
        ...rows.map((r) => r.join(",")),
      ].join("\r\n");
    }

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "FINANCIAL_REPORT_EXPORTED",
      metadata: {
        exportType: type,
        rowCount: csvContent.split("\r\n").length - 1,
      },
    }).catch((err) => console.error("Audit log error:", err));

    const filename = `PujaSphere-${committee.slug}-${type}-${timestamp}.csv`;

    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
      },
    });
  } catch (error: any) {
    if (error?.status === 401 || error?.status === 403 || error?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: error.message },
        { status: error.status }
      );
    }
    console.error("GET /api/workspaces/[slug]/finance/export error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to export financial report" },
      { status: 500 }
    );
  }
}
