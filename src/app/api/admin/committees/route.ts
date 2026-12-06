import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireSuperAdmin, AuthError } from "@/lib/auth";
import { Committee } from "@/models/Committee";
import { CommitteeMembership } from "@/models/CommitteeMembership";
import { toSafeCommittee } from "@/lib/workspace/workspace-sanitize";
import { adminCommitteeQuerySchema } from "@/lib/validation/admin";
import type { ApiResponse, SafeCommittee } from "@/types";

export interface AdminCommitteeItem extends SafeCommittee {
  memberCount: number;
}

export const dynamic = "force-dynamic";
export const instant = false;

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    await connectToDatabase();

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = adminCommitteeQuerySchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid query parameters", errors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { page, limit, search, status, festivalType } = parsed.data;
    const filter: Record<string, unknown> = {};

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { slug: { $regex: escaped, $options: "i" } },
        { city: { $regex: escaped, $options: "i" } },
      ];
    }

    if (status) {
      filter.status = status;
    }

    if (festivalType) {
      filter.festivalTypes = festivalType;
    }

    const skip = (page - 1) * limit;

    const [total, committees] = await Promise.all([
      Committee.countDocuments(filter),
      Committee.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ]);

    // Fetch member counts for each committee
    const committeeIds = committees.map((c) => c._id);
    const memberCounts = await CommitteeMembership.aggregate([
      { $match: { committeeId: { $in: committeeIds } } },
      { $group: { _id: "$committeeId", count: { $sum: 1 } } },
    ]).catch(() => []);

    const countMap = new Map<string, number>();
    for (const m of memberCounts) {
      countMap.set(m._id.toString(), m.count);
    }

    const items: AdminCommitteeItem[] = committees.map((c) => ({
      ...toSafeCommittee(c),
      memberCount: countMap.get(c._id.toString()) || 0,
    }));

    return NextResponse.json<
      ApiResponse<{
        committees: AdminCommitteeItem[];
        pagination: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>
    >({
      success: true,
      message: "Committees retrieved successfully",
      data: {
        committees: items,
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
