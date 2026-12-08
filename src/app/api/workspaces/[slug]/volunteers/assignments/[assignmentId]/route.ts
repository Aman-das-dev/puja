import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireVolunteerCoordinator } from "@/lib/auth/volunteer-auth";
import {
  VolunteerAssignment,
  User,
  Event,
  AuditLog,
} from "@/models";
import { updateVolunteerAssignmentSchema } from "@/lib/validation/volunteer";
import { toSafeVolunteerAssignment } from "@/lib/volunteer/volunteer-sanitize";
import type { ApiResponse, SafeVolunteerAssignment } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; assignmentId: string }>;
}

/**
 * PATCH /api/workspaces/[slug]/volunteers/assignments/[assignmentId]
 * Updates an existing volunteer assignment status or details.
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug, assignmentId } = await params;
    const { user, committee } = await requireVolunteerCoordinator(slug);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = updateVolunteerAssignmentSchema.safeParse(body);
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

    await connectToDatabase();

    const assignment = await VolunteerAssignment.findOne({
      _id: assignmentId,
      committeeId: committee._id,
    });

    if (!assignment) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Volunteer assignment not found" },
        { status: 404 }
      );
    }

    const { status, assignedResponsibility, notes, endDate } = parseResult.data;

    const previousStatus = assignment.status;

    if (status) assignment.status = status;
    if (assignedResponsibility) assignment.assignedResponsibility = assignedResponsibility;
    if (notes !== undefined) assignment.notes = notes || undefined;
    if (endDate !== undefined) {
      assignment.endDate = endDate ? new Date(endDate) : undefined;
    }

    await assignment.save();

    if (status && status !== previousStatus) {
      const action = status === "INACTIVE" ? "VOLUNTEER_UNASSIGNED" : "VOLUNTEER_ASSIGNED";
      await AuditLog.create({
        userId: user.id,
        committeeId: committee._id,
        action,
        metadata: {
          assignmentId: assignment._id.toString(),
          volunteerId: assignment.userId.toString(),
          previousStatus,
          newStatus: status,
        },
      }).catch((err) => console.error("Audit log error:", err));
    }

    const [targetUser, eventDoc] = await Promise.all([
      User.findById(assignment.userId).lean(),
      assignment.eventId ? Event.findById(assignment.eventId).lean() : null,
    ]);

    const safeAssignment = toSafeVolunteerAssignment(
      assignment,
      committee.name,
      committee.slug,
      targetUser?.name,
      targetUser?.email,
      targetUser?.phone,
      eventDoc?.title,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeVolunteerAssignment>>({
      success: true,
      message: "Volunteer assignment updated successfully",
      data: safeAssignment,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("PATCH /api/workspaces/[slug]/volunteers/assignments/[assignmentId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to update volunteer assignment" },
      { status: 500 }
    );
  }
}
