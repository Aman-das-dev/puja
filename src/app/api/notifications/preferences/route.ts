import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { NotificationPreference, AuditLog } from "@/models";
import { getCurrentUser } from "@/lib/auth/authorization";
import { updateNotificationPreferencesSchema } from "@/lib/validation/notification";
import { getUserNotificationPreferences } from "@/lib/notifications/notification-service";
import type { ApiResponse, SafeNotificationPreference } from "@/types";

export const instant = false;

/**
 * GET /api/notifications/preferences
 * Returns the authenticated user's notification preferences.
 */
export async function GET(_req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    await connectToDatabase();
    const prefs = await getUserNotificationPreferences(user.id);

    return NextResponse.json<ApiResponse<SafeNotificationPreference>>({
      success: true,
      message: "Notification preferences retrieved successfully",
      data: prefs,
    });
  } catch (error: unknown) {
    console.error("Error retrieving notification preferences:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to retrieve preferences",
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/notifications/preferences
 * Updates the authenticated user's communication preferences.
 */
export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = updateNotificationPreferencesSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Validation failed" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    let pref = await NotificationPreference.findOne({ userId: user.id });
    if (!pref) {
      pref = new NotificationPreference({ userId: user.id });
    }

    const updates = parseResult.data;
    if (updates.eventAnnouncements !== undefined) {
      pref.eventAnnouncements = updates.eventAnnouncements;
    }
    if (updates.volunteerUpdates !== undefined) {
      pref.volunteerUpdates = updates.volunteerUpdates;
    }
    if (updates.committeeAnnouncements !== undefined) {
      pref.committeeAnnouncements = updates.committeeAnnouncements;
    }
    if (updates.emailNotifications !== undefined) {
      pref.emailNotifications = updates.emailNotifications;
    }

    await pref.save();

    await AuditLog.create({
      userId: user.id,
      action: "NOTIFICATION_PREFERENCES_UPDATED",
      metadata: {
        eventAnnouncements: pref.eventAnnouncements,
        volunteerUpdates: pref.volunteerUpdates,
        committeeAnnouncements: pref.committeeAnnouncements,
        emailNotifications: pref.emailNotifications,
      },
    });

    return NextResponse.json<ApiResponse<SafeNotificationPreference>>({
      success: true,
      message: "Notification preferences updated successfully",
      data: {
        id: pref._id.toString(),
        userId: pref.userId.toString(),
        eventAnnouncements: pref.eventAnnouncements,
        volunteerUpdates: pref.volunteerUpdates,
        committeeAnnouncements: pref.committeeAnnouncements,
        emailNotifications: pref.emailNotifications,
        updatedAt: pref.updatedAt.toISOString(),
      },
    });
  } catch (error: unknown) {
    console.error("Error updating notification preferences:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to update preferences",
      },
      { status: 500 }
    );
  }
}
