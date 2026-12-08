import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireSuperAdmin, AuthError, toSafeUser } from "@/lib/auth";
import { User, type IUser } from "@/models/User";
import { adminUserQuerySchema } from "@/lib/validation/admin";
import type { ApiResponse, SafeUser } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

export async function GET(request: NextRequest) {
  try {
    await requireSuperAdmin();
    await connectToDatabase();

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = adminUserQuerySchema.safeParse(searchParams);

    if (!parsed.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid query parameters", errors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { page, limit, search, accountStatus, globalRole, registrationCategory } = parsed.data;
    const filter: Record<string, unknown> = {};

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }

    if (accountStatus) {
      filter.accountStatus = accountStatus;
    }

    if (globalRole) {
      filter.globalRole = globalRole;
    }

    if (registrationCategory) {
      filter.registrationCategory = registrationCategory;
    }

    const skip = (page - 1) * limit;

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    const safeUsers: SafeUser[] = users.map((u) => toSafeUser(u as unknown as IUser));

    return NextResponse.json<
      ApiResponse<{
        users: SafeUser[];
        pagination: {
          total: number;
          page: number;
          limit: number;
          totalPages: number;
        };
      }>
    >({
      success: true,
      message: "Users retrieved successfully",
      data: {
        users: safeUsers,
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
