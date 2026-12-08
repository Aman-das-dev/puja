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
} from "@/models";
import { formatCurrencyPaise } from "@/lib/validation/finance";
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
    const { committee } = await requireCommitteeMembership(slug);

    await connectToDatabase();

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = committeeReportQuerySchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid query parameters", errors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { type, startDate, endDate, status, page, limit } = parsed.data;
    const committeeId = committee._id;
    const skip = (page - 1) * limit;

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

    let records: Record<string, unknown>[] = [];
    let total = 0;

    switch (type) {
      case "members": {
        const query: Record<string, unknown> = { committeeId, ...dateFilter };
        if (status) query.status = status;

        const [count, memberDocs] = await Promise.all([
          CommitteeMembership.countDocuments(query),
          CommitteeMembership.find(query)
            .sort({ joinedAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("userId", "name email phone")
            .lean(),
        ]);
        total = count;

        records = (
          memberDocs as unknown as Array<{
            _id: { toString(): string };
            userId?: { name?: string; email?: string } | null;
            role: string;
            status: string;
            joinedAt?: Date;
          }>
        ).map((m) => ({
          id: m._id.toString(),
          name: m.userId?.name || "Unknown",
          email: m.userId?.email || "Unknown",
          role: m.role,
          status: m.status,
          date: m.joinedAt ? new Date(m.joinedAt).toISOString() : new Date().toISOString(),
        }));
        break;
      }

      case "events": {
        const query: Record<string, unknown> = { committeeId, ...dateFilter };
        if (status) query.status = status;

        const [count, eventDocs] = await Promise.all([
          Event.countDocuments(query),
          Event.find(query)
            .sort({ startDate: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        ]);
        total = count;

        records = eventDocs.map((e) => ({
          id: e._id.toString(),
          title: e.title,
          festivalType: e.festivalType,
          startDate: e.startDate ? new Date(e.startDate).toISOString() : "",
          endDate: e.endDate ? new Date(e.endDate).toISOString() : "",
          location: e.venueName || e.venueAddress || "",
          status: e.status,
          isPublic: e.visibility === "PUBLIC",
        }));
        break;
      }

      case "volunteers": {
        const query: Record<string, unknown> = { committeeId, ...dateFilter };
        if (status) query.status = status;

        const [count, volunteerDocs] = await Promise.all([
          VolunteerApplication.countDocuments(query),
          VolunteerApplication.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("userId", "name email phone")
            .lean(),
        ]);
        total = count;

        records = (
          volunteerDocs as unknown as Array<{
            _id: { toString(): string };
            userId?: { name?: string; email?: string } | null;
            fullName?: string;
            status: string;
            skills?: string[];
            createdAt?: Date;
          }>
        ).map((v) => ({
          id: v._id.toString(),
          name: v.userId?.name || v.fullName || "Unknown",
          email: v.userId?.email || "Unknown",
          status: v.status,
          skills: Array.isArray(v.skills) ? v.skills.join(", ") : "",
          date: v.createdAt ? new Date(v.createdAt).toISOString() : "",
        }));
        break;
      }

      case "finance": {
        const donQuery: Record<string, unknown> = { committeeId, ...dateFilter };
        if (status) donQuery.status = status;

        const [donations, expenses] = await Promise.all([
          Donation.find(donQuery).sort({ donationDate: -1 }).limit(100).lean(),
          Expense.find({ committeeId, ...dateFilter }).sort({ expenseDate: -1 }).limit(100).lean(),
        ]);

        const combined = [
          ...donations.map((d) => ({
            id: d._id.toString(),
            type: "DONATION",
            description: d.purpose || "Donation",
            donorOrPayee: d.isAnonymous ? "Anonymous Donor" : (d.donorName || "Anonymous"),
            amountPaise: d.amountPaise,
            formattedAmount: formatCurrencyPaise(d.amountPaise, d.currency),
            status: d.status,
            date: d.donationDate ? new Date(d.donationDate).toISOString() : new Date().toISOString(),
          })),
          ...expenses.map((e) => ({
            id: e._id.toString(),
            type: "EXPENSE",
            description: e.description || e.category,
            donorOrPayee: e.category,
            amountPaise: -e.amountPaise,
            formattedAmount: `-${formatCurrencyPaise(e.amountPaise, e.currency)}`,
            status: e.status,
            date: e.expenseDate ? new Date(e.expenseDate).toISOString() : new Date().toISOString(),
          })),
        ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        total = combined.length;
        records = combined.slice(skip, skip + limit);
        break;
      }
    }

    return NextResponse.json<
      ApiResponse<{
        type: string;
        records: Record<string, unknown>[];
        pagination: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>
    >({
      success: true,
      message: `${type} report retrieved successfully`,
      data: {
        type,
        records,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1,
        },
      },
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json<ApiResponse>({ success: false, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json<ApiResponse>({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
