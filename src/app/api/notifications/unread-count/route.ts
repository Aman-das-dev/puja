import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Notification } from "@/models";
import { getCurrentUser } from "@/lib/auth/authorization";
import type { ApiResponse } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

/**
 * GET /api/notifications/unread-count
 * Returns unread notifications count for the authenticated recipient user.
 */
export async function GET(_req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse<{ unreadCount: number }>>({
        success: true,
        message: "Unauthenticated count",
        data: { unreadCount: 0 },
      });
    }

    await connectToDatabase();

    const unreadCount = await Notification.countDocuments({
      recipientUserId: user.id,
      read: false,
    });

    return NextResponse.json<ApiResponse<{ unreadCount: number }>>({
      success: true,
      message: "Unread notification count retrieved",
      data: { unreadCount },
    });
  } catch (error: unknown) {
    console.error("Error retrieving unread count:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to retrieve unread notification count",
      },
      { status: 500 }
    );
  }
}
