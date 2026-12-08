import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireFinanceManager } from "@/lib/auth/finance-auth";
import { Expense, AuditLog, type IExpense } from "@/models";
import { updateExpenseStatusSchema } from "@/lib/validation/finance";
import { toSafeExpense } from "@/lib/finance/finance-sanitize";
import type { ApiResponse, AuditLogAction, SafeExpense } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; expenseId: string }>;
}

/**
 * GET /api/workspaces/[slug]/expenses/[expenseId]
 * Retrieves a single expense record with tenant isolation.
 */
export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug, expenseId } = await params;
    const { committee } = await requireFinanceManager(slug);

    await connectToDatabase();

    const expense = await Expense.findOne({
      _id: expenseId,
      committeeId: committee._id,
    })
      .populate("eventId", "title")
      .populate("recordedBy", "name")
      .populate("approvedBy", "name")
      .lean();

    if (!expense) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Expense record not found in this committee workspace" },
        { status: 404 }
      );
    }

    const popExpense = expense as unknown as {
      eventId?: { title?: string } | null;
      recordedBy?: { name?: string } | null;
      approvedBy?: { name?: string } | null;
    };

    const safeExpense = toSafeExpense(
      expense as unknown as IExpense,
      committee.name,
      committee.slug,
      popExpense.eventId?.title,
      popExpense.recordedBy?.name,
      popExpense.approvedBy?.name
    );

    return NextResponse.json<ApiResponse<SafeExpense>>({
      success: true,
      message: "Expense retrieved successfully",
      data: safeExpense,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("GET /api/workspaces/[slug]/expenses/[expenseId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve expense" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[slug]/expenses/[expenseId]
 * Updates expense status (approval, rejection, correction).
 * STRICT POLICY: The creator of an expense cannot approve their own expense.
 */
export async function PATCH(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug, expenseId } = await params;
    const { user, committee } = await requireFinanceManager(slug);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = updateExpenseStatusSchema.safeParse(body);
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

    const { status, internalNotes } = parseResult.data;

    await connectToDatabase();

    const expense = await Expense.findOne({
      _id: expenseId,
      committeeId: committee._id,
    });

    if (!expense) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Expense record not found in this committee workspace" },
        { status: 404 }
      );
    }

    if (status === "APPROVED" && expense.recordedBy.toString() === user.id) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Approval policy violation: The creator of an expense cannot approve their own expense. Another authorized manager must review and approve it.",
        },
        { status: 403 }
      );
    }

    const previousStatus = expense.status;

    if (status === "APPROVED") {
      expense.status = "APPROVED";
      expense.approvedBy = user.id as unknown as typeof expense.approvedBy;
      expense.approvedAt = new Date();
    } else {
      expense.status = status;
    }

    if (internalNotes) {
      expense.internalNotes = internalNotes;
    }

    await expense.save();

    let auditAction: AuditLogAction = "EXPENSE_APPROVED";
    if (status === "REJECTED") auditAction = "EXPENSE_REJECTED";
    else if (status === "CORRECTED") auditAction = "EXPENSE_CORRECTED";

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: auditAction,
      metadata: {
        expenseId: expense._id.toString(),
        expenseReference: expense.expenseReference,
        previousStatus,
        newStatus: status,
        amountPaise: expense.amountPaise,
        category: expense.category,
      },
    }).catch((err) => console.error("Audit log error:", err));

    const safeExpense = toSafeExpense(
      expense,
      committee.name,
      committee.slug,
      undefined,
      undefined,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeExpense>>({
      success: true,
      message: `Expense status updated to ${status} successfully`,
      data: safeExpense,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("PATCH /api/workspaces/[slug]/expenses/[expenseId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to update expense status" },
      { status: 500 }
    );
  }
}
