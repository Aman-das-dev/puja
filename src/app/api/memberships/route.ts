import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/authorization";
import { getUserMemberships } from "@/lib/auth/membership-auth";
import type { ApiResponse, SafeMembership } from "@/types";

/**
 * GET: Lists all memberships belonging to the authenticated user.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    const memberships = await getUserMemberships(user.id);

    return NextResponse.json<ApiResponse<{ memberships: SafeMembership[] }>>({
      success: true,
      message: "User memberships retrieved successfully",
      data: { memberships },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}
