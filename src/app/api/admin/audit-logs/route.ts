import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireSuperAdmin, AuthError } from "@/lib/auth";
import { AuditLog } from "@/models/AuditLog";
import { adminAuditLogQuerySchema } from "@/lib/validation/admin";
import type { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    await connectToDatabase();

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = adminAuditLogQuerySchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid query parameters", errors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { page, limit, action, userId, committeeId, startDate, endDate } = parsed.data;
    const filter: Record<string, unknown> = {};

    if (action) {
      filter.action = action;
    }

    if (userId) {
      filter.userId = userId;
    }

    if (committeeId) {
      filter.committeeId = committeeId;
    }

    if (startDate || endDate) {
      const dateFilter: Record<string, Date> = {};
      if (startDate) {
        const d = new Date(startDate);
        if (!isNaN(d.getTime())) dateFilter.$gte = d;
      }
      if (endDate) {
        const d = new Date(endDate);
        if (!isNaN(d.getTime())) dateFilter.$lte = d;
      }
      if (Object.keys(dateFilter).length > 0) {
        filter.createdAt = dateFilter;
      }
    }

    const skip = (page - 1) * limit;

    const [total, logs] = await Promise.all([
      AuditLog.countDocuments(filter),
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("userId", "name email globalRole")
        .populate("committeeId", "name slug")
        .lean(),
    ]);

    interface PopulatedAuditLog {
      _id: { toString(): string };
      userId?: { _id?: { toString(): string }; toString(): string; name?: string; email?: string } | null;
      committeeId?: { _id?: { toString(): string }; toString(): string; name?: string; slug?: string } | null;
      action: string;
      metadata?: Record<string, unknown> | null;
      ipAddress?: string;
      createdAt?: Date;
    }

    // Redact sensitive patterns from metadata
    const sanitizedLogs = (logs as unknown as PopulatedAuditLog[]).map((log) => {
      let safeMeta: Record<string, unknown> = log.metadata || {};
      if (typeof safeMeta === "object" && safeMeta !== null) {
        const copy = { ...safeMeta };
        delete copy.token;
        delete copy.password;
        delete copy.passwordHash;
        delete copy.tokenHash;
        delete copy.secret;
        safeMeta = copy;
      }

      return {
        id: log._id.toString(),
        userId: log.userId?._id?.toString() || log.userId?.toString(),
        userName: log.userId?.name,
        userEmail: log.userId?.email,
        committeeId: log.committeeId?._id?.toString() || log.committeeId?.toString(),
        committeeName: log.committeeId?.name,
        committeeSlug: log.committeeId?.slug,
        action: log.action,
        metadata: safeMeta,
        ipAddress: log.ipAddress,
        createdAt: log.createdAt ? new Date(log.createdAt).toISOString() : new Date().toISOString(),
      };
    });

    return NextResponse.json<
      ApiResponse<{
        logs: typeof sanitizedLogs;
        pagination: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>
    >({
      success: true,
      message: "Audit logs retrieved successfully",
      data: {
        logs: sanitizedLogs,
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
