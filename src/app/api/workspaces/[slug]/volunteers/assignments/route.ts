import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireVolunteerCoordinator } from "@/lib/auth/volunteer-auth";
import {
  VolunteerAssignment,
  CommitteeMembership,
  User,
  Event,
  AuditLog,
} from "@/models";
import { createVolunteerAssignmentSchema } from "@/lib/validation/volunteer";
import { toSafeVolunteerAssignment } from "@/lib/volunteer/volunteer-sanitize";
import type { ApiResponse, SafeVolunteerAssignment } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

/**
 * POST /api/workspaces/[slug]/volunteers/assignments
 * Assigns a volunteer to a general responsibility.
 * Only authorized coordinators or committee admins can create assignments.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug } = await params;
    const { user, committee } = await requireVolunteerCoordinator(slug);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = createVolunteerAssignmentSchema.safeParse(body);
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

    const { userId, assignedResponsibility, notes, eventId, endDate } = parseResult.data;

    await connectToDatabase();

    // Verify target volunteer belongs to this committee
    const targetMembership = await CommitteeMembership.findOne({
      userId,
      committeeId: committee._id,
      status: "ACTIVE",
    });

    if (!targetMembership) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "User is not an active volunteer or member of this committee",
        },
        { status: 400 }
      );
    }

    // Verify event belongs to this committee if provided
    let eventTitle: string | undefined;
    if (eventId) {
      const eventDoc = await Event.findOne({
        _id: eventId,
        committeeId: committee._id,
      });
      if (!eventDoc) {
        return NextResponse.json<ApiResponse>(
          { success: false, message: "Event not found in this committee workspace" },
          { status: 400 }
        );
      }
      eventTitle = eventDoc.title;
    }

    const targetUser = await User.findById(userId).lean();
    if (!targetUser) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Volunteer user not found" },
        { status: 404 }
      );
    }

    const assignment = await VolunteerAssignment.create({
      userId,
      committeeId: committee._id,
      eventId: eventId || undefined,
      assignedResponsibility,
      notes: notes || undefined,
      status: "ACTIVE",
      assignedAt: new Date(),
      assignedBy: user.id,
      endDate: endDate ? new Date(endDate) : undefined,
    });

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "VOLUNTEER_ASSIGNED",
      metadata: {
        assignmentId: assignment._id.toString(),
        volunteerId: userId,
        assignedResponsibility,
        eventId,
      },
    }).catch((err) => console.error("Audit log error:", err));

    const safeAssignment = toSafeVolunteerAssignment(
      assignment,
      committee.name,
      committee.slug,
      targetUser.name,
      targetUser.email,
      targetUser.phone,
      eventTitle,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeVolunteerAssignment>>(
      {
        success: true,
        message: "Volunteer responsibility assigned successfully",
        data: safeAssignment,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("POST /api/workspaces/[slug]/volunteers/assignments error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to create volunteer assignment" },
      { status: 500 }
    );
  }
}
