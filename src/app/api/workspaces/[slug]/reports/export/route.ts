import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireCommitteeMembership } from "@/lib/auth/committee-auth";
import { AuthError } from "@/lib/auth";
import {
  CommitteeMembership,
  Event,
  VolunteerApplication,
  Donation,
  Expense,
  AuditLog,
} from "@/models";
import { sanitizeCsvCell } from "@/lib/finance/finance-sanitize";
import { committeeReportQuerySchema } from "@/lib/validation/analytics";
import type { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const { user, committee } = await requireCommitteeMembership(slug);

    await connectToDatabase();

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = committeeReportQuerySchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid query parameters" },
        { status: 400 }
      );
    }

    const { type, startDate, endDate, status } = parsed.data;
    const committeeId = committee._id;

    const dateFilter: Record<string, unknown> = {};
    if (startDate || endDate) {
      const range: Record<string, Date> = {};
      if (startDate) {
        const d = new Date(startDate);
        if (!isNaN(d.getTime())) range.$gte = d;
      }
      if (endDate) {
        const d = new Date(endDate);
        if (!isNaN(d.getTime())) range.$lte = d;
      }
      if (Object.keys(range).length > 0) {
        dateFilter.createdAt = range;
      }
    }

    let csvContent = "";
    const MAX_EXPORT_LIMIT = 2000;

    switch (type) {
      case "members": {
        const query: Record<string, unknown> = { committeeId, ...dateFilter };
        if (status) query.status = status;

        const members = await CommitteeMembership.find(query)
          .sort({ joinedAt: -1 })
          .limit(MAX_EXPORT_LIMIT)
          .populate("userId", "name email")
          .lean();

        const headers = ["Member Name", "Email", "Role", "Status", "Joined Date"];
        const rows = (
          members as unknown as Array<{
            userId?: { name?: string; email?: string } | null;
            role: string;
            status: string;
            joinedAt?: Date;
          }>
        ).map((m) => [
          sanitizeCsvCell(m.userId?.name || "Unknown"),
          sanitizeCsvCell(m.userId?.email || "Unknown"),
          sanitizeCsvCell(m.role),
          sanitizeCsvCell(m.status),
          sanitizeCsvCell(m.joinedAt ? new Date(m.joinedAt).toISOString() : ""),
        ]);

        csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
        break;
      }

      case "events": {
        const query: Record<string, unknown> = { committeeId, ...dateFilter };
        if (status) query.status = status;

        const events = await Event.find(query)
          .sort({ startDate: -1 })
          .limit(MAX_EXPORT_LIMIT)
          .lean();

        const headers = ["Title", "Festival", "Start Date", "End Date", "Location", "Status", "Visibility"];
        const rows = events.map((e) => [
          sanitizeCsvCell(e.title),
          sanitizeCsvCell(e.festivalType),
          sanitizeCsvCell(e.startDate ? new Date(e.startDate).toISOString() : ""),
          sanitizeCsvCell(e.endDate ? new Date(e.endDate).toISOString() : ""),
          sanitizeCsvCell(e.venueName || e.venueAddress || ""),
          sanitizeCsvCell(e.status),
          sanitizeCsvCell(e.visibility === "PUBLIC" ? "Public" : "Private"),
        ]);

        csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
        break;
      }

      case "volunteers": {
        const query: Record<string, unknown> = { committeeId, ...dateFilter };
        if (status) query.status = status;

        const volunteers = await VolunteerApplication.find(query)
          .sort({ createdAt: -1 })
          .limit(MAX_EXPORT_LIMIT)
          .populate("userId", "name email")
          .lean();

        const headers = ["Volunteer Name", "Email", "Status", "Skills", "Applied Date"];
        const rows = (
          volunteers as unknown as Array<{
            userId?: { name?: string; email?: string } | null;
            fullName?: string;
            status: string;
            skills?: string[];
            createdAt?: Date;
          }>
        ).map((v) => [
          sanitizeCsvCell(v.userId?.name || v.fullName || "Unknown"),
          sanitizeCsvCell(v.userId?.email || "Unknown"),
          sanitizeCsvCell(v.status),
          sanitizeCsvCell(Array.isArray(v.skills) ? v.skills.join("; ") : ""),
          sanitizeCsvCell(v.createdAt ? new Date(v.createdAt).toISOString() : ""),
        ]);

        csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
        break;
      }

      case "finance": {
        const donQuery: Record<string, unknown> = { committeeId, ...dateFilter };
        if (status) donQuery.status = status;

        const [donations, expenses] = await Promise.all([
          Donation.find(donQuery).sort({ donationDate: -1 }).limit(1000).lean(),
          Expense.find({ committeeId, ...dateFilter }).sort({ expenseDate: -1 }).limit(1000).lean(),
        ]);

        const headers = ["Transaction Type", "Description", "Donor / Payee", "Amount (INR)", "Status", "Date"];
        const rows: string[][] = [];

        for (const d of donations) {
          rows.push([
            sanitizeCsvCell("DONATION"),
            sanitizeCsvCell(d.purpose || "Donation"),
            sanitizeCsvCell(d.isAnonymous ? "Anonymous Donor" : (d.donorName || "Anonymous")),
            sanitizeCsvCell((d.amountPaise / 100).toFixed(2)),
            sanitizeCsvCell(d.status),
            sanitizeCsvCell(d.donationDate ? new Date(d.donationDate).toISOString() : ""),
          ]);
        }

        for (const e of expenses) {
          rows.push([
            sanitizeCsvCell("EXPENSE"),
            sanitizeCsvCell(e.description || e.category),
            sanitizeCsvCell(e.category),
            sanitizeCsvCell(`-${(e.amountPaise / 100).toFixed(2)}`),
            sanitizeCsvCell(e.status),
            sanitizeCsvCell(e.expenseDate ? new Date(e.expenseDate).toISOString() : ""),
          ]);
        }

        csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
        break;
      }
    }

    // Record audit log
    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "REPORT_EXPORTED",
      metadata: {
        reportType: type,
        committeeSlug: committee.slug,
        filter: { startDate, endDate, status },
      },
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
    });

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = `${committee.slug}-${type}-report-${timestamp}.csv`;

    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json<ApiResponse>({ success: false, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json<ApiResponse>({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
