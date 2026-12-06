import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Notification } from "@/models";
import { getCurrentUser } from "@/lib/auth/authorization";
import type { ApiResponse } from "@/types";

export const instant = false;

/**
 * POST /api/notifications/mark-all-read
 * Marks all unread notifications as read for the authenticated recipient user only.
 */
export async function POST(_req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    await connectToDatabase();

    const updateResult = await Notification.updateMany(
      { recipientUserId: user.id, read: false },
      { $set: { read: true } }
    );

    return NextResponse.json<ApiResponse<{ modifiedCount: number }>>({
      success: true,
      message: "All unread notifications marked as read",
      data: {
        modifiedCount: updateResult.modifiedCount,
      },
    });
  } catch (error: unknown) {
    console.error("Error marking all notifications as read:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to mark notifications as read",
      },
      { status: 500 }
    );
  }
}
