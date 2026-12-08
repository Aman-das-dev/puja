import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Notification, Committee, type INotification } from "@/models";
import { getCurrentUser } from "@/lib/auth/authorization";
import { notificationQuerySchema } from "@/lib/validation/notification";
import { toSafeNotification } from "@/lib/notifications/notification-service";
import type { ApiResponse, SafeNotification } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

interface NotificationListResponse {
  notifications: SafeNotification[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  unreadCount: number;
}

/**
 * GET /api/notifications
 * Lists paginated notifications strictly scoped to the authenticated recipient user.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required to access notifications" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const queryResult = notificationQuerySchema.safeParse({
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
      read: searchParams.get("read") ?? undefined,
      category: searchParams.get("category") ?? undefined,
    });

    if (!queryResult.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid query parameters" },
        { status: 400 }
      );
    }

    const { page, limit, read, category } = queryResult.data;
    const skip = (page - 1) * limit;

    await connectToDatabase();

    const filter: Record<string, unknown> = {
      recipientUserId: user.id,
    };

    if (read === "true") filter.read = true;
    if (read === "false") filter.read = false;
    if (category) filter.category = category;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipientUserId: user.id, read: false }),
    ]);

    // Resolve committee details for committee-scoped notifications
    const committeeIds: string[] = Array.from(
      new Set(
        notifications
          .map((n) => n.committeeId?.toString())
          .filter((id): id is string => Boolean(id))
      )
    );

    const committees = await Committee.find({ _id: { $in: committeeIds } })
      .select("name slug")
      .lean();

    const committeeMap = new Map<string, { name: string; slug: string }>(
      committees.map((c) => [c._id.toString(), { name: c.name, slug: c.slug }])
    );

    const safeNotifications: SafeNotification[] = notifications.map((n) =>
      toSafeNotification(
        n as unknown as INotification,
        n.committeeId ? committeeMap.get(n.committeeId.toString()) : null
      )
    );

    return NextResponse.json<ApiResponse<NotificationListResponse>>({
      success: true,
      message: "Notifications retrieved successfully",
      data: {
        notifications: safeNotifications,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
        unreadCount,
      },
    });
  } catch (error: unknown) {
    console.error("Error retrieving notifications:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to retrieve notifications",
      },
      { status: 500 }
    );
  }
}
