import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Notification, Committee } from "@/models";
import { getCurrentUser } from "@/lib/auth/authorization";
import { updateNotificationSchema } from "@/lib/validation/notification";
import { toSafeNotification } from "@/lib/notifications/notification-service";
import type { ApiResponse, SafeNotification } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ notificationId: string }>;
}

/**
 * PATCH /api/notifications/[notificationId]
 * Updates notification read state. Enforces strict recipient ownership.
 */
export async function PATCH(req: NextRequest, { params }: RouteProps) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required to update notification" },
        { status: 401 }
      );
    }

    const { notificationId } = await params;
    if (!notificationId || !/^[a-f\d]{24}$/i.test(notificationId)) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid notification ID format" },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = updateNotificationSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Validation failed: 'read' status is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Query MUST include recipientUserId to prevent IDOR / cross-user mutations
    const notification = await Notification.findOne({
      _id: notificationId,
      recipientUserId: user.id,
    });

    if (!notification) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Notification not found or does not belong to the current user",
        },
        { status: 404 }
      );
    }

    notification.read = parseResult.data.read;
    await notification.save();

    let committee: { name: string; slug: string } | null = null;
    if (notification.committeeId) {
      committee = await Committee.findById(notification.committeeId)
        .select("name slug")
        .lean();
    }

    return NextResponse.json<ApiResponse<SafeNotification>>({
      success: true,
      message: "Notification updated successfully",
      data: toSafeNotification(notification, committee),
    });
  } catch (error: unknown) {
    console.error("Error updating notification status:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to update notification",
      },
      { status: 500 }
    );
  }
}
