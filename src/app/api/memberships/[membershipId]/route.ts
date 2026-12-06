import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/authorization";
import { getAuthorizedMembership } from "@/lib/auth/membership-auth";
import { toSafeMembership } from "@/lib/membership/membership-sanitize";
import type { ApiResponse, SafeMembership } from "@/types";

interface RouteContext {
  params: Promise<{ membershipId: string }>;
}

/**
 * GET: Retrieves a single authorized membership record.
 * Allowed for the membership owner or an authorized committee admin.
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    const { membershipId } = await context.params;
    const { membership, committee, memberUser } = await getAuthorizedMembership(
      user,
      membershipId
    );

    return NextResponse.json<ApiResponse<{ membership: SafeMembership }>>({
      success: true,
      message: "Membership retrieved successfully",
      data: {
        membership: toSafeMembership(membership, committee, memberUser),
      },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}
