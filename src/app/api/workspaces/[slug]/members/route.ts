import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/authorization";
import { listCommitteeMembers } from "@/lib/auth/membership-auth";
import type { ApiResponse, SafeMembership } from "@/types";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

/**
 * GET: Lists official committee member roster.
 * Restricted to active COMMITTEE_ADMIN members of this committee.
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

    const { slug } = await context.params;
    const members = await listCommitteeMembers(user, slug);

    return NextResponse.json<ApiResponse<{ members: SafeMembership[] }>>({
      success: true,
      message: "Committee members retrieved successfully",
      data: { members },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}
