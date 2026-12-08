import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { resolveCommittee, requireCommitteeAdmin } from "@/lib/auth/committee-auth";
import { Announcement, CommitteeMembership, User, AuditLog } from "@/models";
import { createAnnouncementSchema } from "@/lib/validation/notification";
import { sendNotification } from "@/lib/notifications/notification-service";
import type { ApiResponse, SafeAnnouncement } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

interface AnnouncementLike {
  _id: { toString(): string };
  committeeId: { toString(): string };
  authorUserId: { toString(): string };
  title: string;
  message: string;
  status: SafeAnnouncement["status"];
  targetAudience: SafeAnnouncement["targetAudience"];
  publishedAt?: Date | null;
  expiresAt?: Date | null;
  destinationPath?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Helper to format announcement for API responses.
 */
function toSafeAnnouncement(
  doc: AnnouncementLike,
  committee: { name: string; slug: string },
  authorName?: string
): SafeAnnouncement {
  return {
    id: doc._id.toString(),
    committeeId: doc.committeeId.toString(),
    committeeName: committee.name,
    committeeSlug: committee.slug,
    authorUserId: doc.authorUserId.toString(),
    authorName: authorName || "Committee Admin",
    title: doc.title,
    message: doc.message,
    status: doc.status,
    targetAudience: doc.targetAudience,
    publishedAt: doc.publishedAt ? doc.publishedAt.toISOString() : null,
    expiresAt: doc.expiresAt ? doc.expiresAt.toISOString() : null,
    destinationPath: doc.destinationPath,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

/**
 * GET /api/workspaces/[slug]/announcements
 * Lists announcements for the committee. Enforces tenant isolation.
 */
export async function GET(_req: NextRequest, { params }: RouteProps) {
  try {
    const { slug } = await params;
    const committee = await resolveCommittee(slug);
    if (!committee) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Committee workspace not found" },
        { status: 404 }
      );
    }

    await connectToDatabase();

    const announcements = await Announcement.find({
      committeeId: committee._id,
      status: "PUBLISHED",
    })
      .sort({ publishedAt: -1 })
      .limit(50)
      .lean();

    const authorIds = [...new Set(announcements.map((a) => a.authorUserId.toString()))];
    const authors = await User.find({ _id: { $in: authorIds } })
      .select("name")
      .lean();
    const authorMap = new Map(authors.map((u) => [u._id.toString(), u.name]));

    const safeList = announcements.map((a) =>
      toSafeAnnouncement(a, committee, authorMap.get(a.authorUserId.toString()))
    );

    return NextResponse.json<ApiResponse<SafeAnnouncement[]>>({
      success: true,
      message: "Announcements retrieved successfully",
      data: safeList,
    });
  } catch (error: unknown) {
    console.error("Error retrieving announcements:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to retrieve announcements",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[slug]/announcements
 * Publishes an announcement for the committee. Restricted to COMMITTEE_ADMIN.
 */
export async function POST(req: NextRequest, { params }: RouteProps) {
  try {
    const { slug } = await params;
    const { user, committee } = await requireCommitteeAdmin(slug);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = createAnnouncementSchema.safeParse(body);
    if (!parseResult.success) {
      const errors: Record<string, string[]> = {};
      for (const issue of parseResult.error.issues) {
        const path = issue.path.join(".") || "form";
        errors[path] = errors[path] || [];
        errors[path].push(issue.message);
      }
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Validation failed", errors },
        { status: 400 }
      );
    }

    const { title, message, targetAudience, destinationPath, expiresAt } = parseResult.data;

    await connectToDatabase();

    const announcement = await Announcement.create({
      committeeId: committee._id,
      authorUserId: user.id,
      title,
      message,
      status: "PUBLISHED",
      targetAudience,
      destinationPath: destinationPath || undefined,
      expiresAt: expiresAt ? new Date(expiresAt) : undefined,
      publishedAt: new Date(),
    });

    // Audit Log
    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "ANNOUNCEMENT_PUBLISHED",
      metadata: {
        announcementId: announcement._id.toString(),
        title,
        targetAudience,
      },
    });

    // Bounded fan-out in-app notification to committee members (max 100 members)
    try {
      const memberships = await CommitteeMembership.find({
        committeeId: committee._id,
      })
        .limit(100)
        .lean();

      for (const member of memberships) {
        // Skip author from getting alert of their own announcement
        if (member.userId.toString() === user.id) continue;

        await sendNotification({
          recipientUserId: member.userId,
          committeeId: committee._id,
          category: "ANNOUNCEMENT",
          title: `[${committee.name}] ${title}`,
          message: message.slice(0, 150),
          destinationPath: destinationPath || `/workspaces/${committee.slug}`,
          deduplicationKey: `announcement_${announcement._id.toString()}_${member.userId.toString()}`,
        });
      }
    } catch (fanoutErr) {
      console.warn("Announcement notification fan-out non-fatal error:", fanoutErr);
    }

    return NextResponse.json<ApiResponse<SafeAnnouncement>>(
      {
        success: true,
        message: "Announcement published successfully",
        data: toSafeAnnouncement(announcement, committee, user.name),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const status = (error as { status?: number })?.status || 500;
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to publish announcement",
      },
      { status }
    );
  }
}
