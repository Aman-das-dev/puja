import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireFinanceManager } from "@/lib/auth/finance-auth";
import { Expense, Event, AuditLog, type IExpense } from "@/models";
import { recordExpenseSchema } from "@/lib/validation/finance";
import { toSafeExpense } from "@/lib/finance/finance-sanitize";
import type { ApiResponse, SafeExpense } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

/**
 * GET /api/workspaces/[slug]/expenses
 * Retrieves expenses for a committee workspace.
 * Requires authorized FINANCE_MANAGER or COMMITTEE_ADMIN.
 */
export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug } = await params;
    const { committee } = await requireFinanceManager(slug);

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const status = searchParams.get("status");
    const eventId = searchParams.get("eventId");
    const paymentMethod = searchParams.get("paymentMethod");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const skip = (page - 1) * limit;

    await connectToDatabase();

    const query: Record<string, unknown> = {
      committeeId: committee._id,
    };

    if (category) query.category = category;
    if (status) query.status = status;
    if (eventId) query.eventId = eventId;
    if (paymentMethod) query.paymentMethod = paymentMethod;

    const [expenses, total] = await Promise.all([
      Expense.find(query)
        .sort({ expenseDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("eventId", "title")
        .populate("recordedBy", "name")
        .populate("approvedBy", "name")
        .lean(),
      Expense.countDocuments(query),
    ]);

    interface PopulatedExpense {
      eventId?: { title?: string } | null;
      recordedBy?: { name?: string } | null;
      approvedBy?: { name?: string } | null;
    }

    const safeExpenses: SafeExpense[] = expenses.map((e) => {
      const pop = e as unknown as PopulatedExpense;
      return toSafeExpense(
        e as unknown as IExpense,
        committee.name,
        committee.slug,
        pop.eventId?.title,
        pop.recordedBy?.name,
        pop.approvedBy?.name
      );
    });

    return NextResponse.json<
      ApiResponse<{
        expenses: SafeExpense[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>
    >({
      success: true,
      message: "Expenses retrieved successfully",
      data: {
        expenses: safeExpenses,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("GET /api/workspaces/[slug]/expenses error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve expenses" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[slug]/expenses
 * Records a new expenditure for the committee workspace.
 * Requires authorized FINANCE_MANAGER or COMMITTEE_ADMIN.
 */
export async function POST(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug } = await params;
    const { user, committee } = await requireFinanceManager(slug);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = recordExpenseSchema.safeParse(body);
    if (!parseResult.success) {
      const errors: Record<string, string[]> = {};
      for (const issue of parseResult.error.issues) {
        const path = issue.path.join(".") || "form";
        errors[path] = errors[path] || [];
        errors[path].push(issue.message);
      }
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Validation failed", errors },
        { status: 400 }
      );
    }

    const {
      eventId,
      expenseReference,
      category,
      description,
      amount,
      currency,
      paymentMethod,
      expenseDate,
      documentReference,
      internalNotes,
    } = parseResult.data;

    await connectToDatabase();

    // Verify event belongs to committee if provided
    let eventTitle: string | undefined;
    if (eventId) {
      const eventDoc = await Event.findOne({
        _id: eventId,
        committeeId: committee._id,
      });
      if (!eventDoc) {
        return NextResponse.json<ApiResponse>(
          { success: false, message: "Event not found in this committee workspace" },
          { status: 400 }
        );
      }
      eventTitle = eventDoc.title;
    }

    const prefix = (committee.slug || "PUJA").replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase();
    const generatedRef = expenseReference && expenseReference.trim() !== ""
      ? expenseReference.trim()
      : `EXP-${prefix}-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;

    const expense = await Expense.create({
      committeeId: committee._id,
      eventId: eventId || undefined,
      expenseReference: generatedRef,
      category,
      description,
      amountPaise: amount,
      currency: currency || "INR",
      paymentMethod,
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
      recordedBy: user.id,
      status: "PENDING_APPROVAL",
      documentReference: documentReference ? documentReference.trim() : undefined,
      internalNotes: internalNotes || undefined,
    });

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "EXPENSE_RECORDED",
      metadata: {
        expenseId: expense._id.toString(),
        expenseReference: generatedRef,
        category,
        amountPaise: amount,
        currency,
        paymentMethod,
      },
    }).catch((err) => console.error("Audit log error:", err));

    const safeExpense = toSafeExpense(
      expense,
      committee.name,
      committee.slug,
      eventTitle,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeExpense>>(
      {
        success: true,
        message: "Expense recorded successfully and pending approval",
        data: safeExpense,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("POST /api/workspaces/[slug]/expenses error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to record expense" },
      { status: 500 }
    );
  }
}
