import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import {
  requireVolunteerCoordinator,
  getVolunteerContext,
} from "@/lib/auth/volunteer-auth";
import {
  Shift,
  ShiftAssignment,
  ShiftAttendance,
  Event,
  User,
  AuditLog,
  type IShiftAssignment,
  type IShiftAttendance,
} from "@/models";
import { updateShiftSchema } from "@/lib/validation/volunteer";
import {
  toSafeShift,
  toSafeShiftAssignment,
  toSafeShiftAttendance,
} from "@/lib/volunteer/volunteer-sanitize";
import { sendShiftCancelledEmail } from "@/lib/email/email-service";
import { sendNotification } from "@/lib/notifications/notification-service";
import type { ApiResponse, SafeShift, SafeShiftAttendance } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; shiftId: string }>;
}

/**
 * GET /api/workspaces/[slug]/shifts/[shiftId]
 * Retrieves single shift details including assignments and attendance records.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug, shiftId } = await params;
    const { user, committee } = await getVolunteerContext(slug);

    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (!committee) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Committee workspace not found" },
        { status: 404 }
      );
    }

    await connectToDatabase();

    const shift = await Shift.findOne({
      _id: shiftId,
      committeeId: committee._id,
    });

    if (!shift) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Shift not found" },
        { status: 404 }
      );
    }

    const [eventDoc, creatorUser, rawAssignments, rawAttendance] = await Promise.all([
      shift.eventId ? Event.findById(shift.eventId).lean() : null,
      User.findById(shift.createdBy).lean(),
      ShiftAssignment.find({ shiftId: shift._id, status: "ASSIGNED" }).lean(),
      ShiftAttendance.find({ shiftId: shift._id }).lean(),
    ]);

    const assignedUserIds = rawAssignments.map((a) => a.volunteerId.toString());
    const attendanceUserIds = rawAttendance.map((att) => att.volunteerId.toString());
    const allUserIds = Array.from(new Set([...assignedUserIds, ...attendanceUserIds]));

    const users = await User.find(
      { _id: { $in: allUserIds } },
      { name: 1, email: 1, phone: 1 }
    ).lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    const safeAssignments = rawAssignments.map((a) => {
      const u = userMap.get(a.volunteerId.toString());
      return toSafeShiftAssignment(
        a as unknown as IShiftAssignment,
        shift.title,
        u?.name,
        u?.email,
        u?.phone
      );
    });

    const safeAttendance: SafeShiftAttendance[] = rawAttendance.map((att) => {
      const u = userMap.get(att.volunteerId.toString());
      return toSafeShiftAttendance(
        att as unknown as IShiftAttendance,
        shift.title,
        u?.name
      );
    });

    const safeShift = toSafeShift(
      shift,
      committee.name,
      committee.slug,
      eventDoc?.title,
      creatorUser?.name,
      safeAssignments
    );

    return NextResponse.json<
      ApiResponse<{
        shift: SafeShift;
        attendance: SafeShiftAttendance[];
      }>
    >({
      success: true,
      message: "Shift retrieved successfully",
      data: {
        shift: safeShift,
        attendance: safeAttendance,
      },
    });
  } catch (error) {
    console.error("GET /api/workspaces/[slug]/shifts/[shiftId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve shift" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[slug]/shifts/[shiftId]
 * Updates a shift's details or status.
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug, shiftId } = await params;
    const { user, committee } = await requireVolunteerCoordinator(slug);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = updateShiftSchema.safeParse(body);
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

    const shift = await Shift.findOne({
      _id: shiftId,
      committeeId: committee._id,
    });

    if (!shift) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Shift not found" },
        { status: 404 }
      );
    }

    const updates = parseResult.data;
    const previousStatus = shift.status;

    if (updates.title) shift.title = updates.title;
    if (updates.responsibility) shift.responsibility = updates.responsibility;
    if (updates.description) shift.description = updates.description;
    if (updates.startDate) shift.startDate = new Date(updates.startDate);
    if (updates.endDate) shift.endDate = new Date(updates.endDate);
    if (updates.timeZone) shift.timeZone = updates.timeZone;
    if (updates.venue) shift.venue = updates.venue;
    if (updates.requiredVolunteers) shift.requiredVolunteers = updates.requiredVolunteers;
    if (updates.eventId !== undefined) {
      shift.eventId = updates.eventId
        ? (updates.eventId as unknown as typeof shift.eventId)
        : undefined;
    }
    if (updates.status) shift.status = updates.status;
    shift.updatedBy = user.id as unknown as typeof shift.updatedBy;

    await shift.save();

    if (updates.status === "CANCELLED" && previousStatus !== "CANCELLED") {
      await AuditLog.create({
        userId: user.id,
        committeeId: committee._id,
        action: "SHIFT_CANCELLED",
        metadata: {
          shiftId: shift._id.toString(),
          title: shift.title,
        },
      }).catch((err) => console.error("Audit log error:", err));

      // Notify assigned volunteers
      if (shift.assignedVolunteerIds && shift.assignedVolunteerIds.length > 0) {
        const assignedUsers = await User.find(
          { _id: { $in: shift.assignedVolunteerIds } },
          { name: 1, email: 1 }
        ).lean();

        for (const u of assignedUsers) {
          sendShiftCancelledEmail(u.email, u.name, committee.name, shift.title).catch(
            (err) => console.error("Email notification error:", err)
          );

          sendNotification({
            recipientUserId: u._id.toString(),
            committeeId: committee._id.toString(),
            category: "VOLUNTEER",
            title: "Volunteer Shift Cancelled",
            message: `The shift "${shift.title}" at ${committee.name} has been cancelled.`,
            destinationPath: `/workspaces/${slug}/shifts`,
            deduplicationKey: `shift-cancelled-${shift._id.toString()}-${u._id.toString()}`,
            metadata: { shiftId: shift._id.toString() },
          }).catch((err) => console.error("Notification error:", err));
        }
      }
    } else {
      await AuditLog.create({
        userId: user.id,
        committeeId: committee._id,
        action: "SHIFT_UPDATED",
        metadata: {
          shiftId: shift._id.toString(),
          updates,
        },
      }).catch((err) => console.error("Audit log error:", err));
    }

    const safeShift = toSafeShift(
      shift,
      committee.name,
      committee.slug,
      undefined,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeShift>>({
      success: true,
      message: "Shift updated successfully",
      data: safeShift,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("PATCH /api/workspaces/[slug]/shifts/[shiftId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to update shift" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[slug]/shifts/[shiftId]
 * Cancels a shift, preserving audit history and historical assignment records.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug, shiftId } = await params;
    const { user, committee } = await requireVolunteerCoordinator(slug);

    await connectToDatabase();

    const shift = await Shift.findOne({
      _id: shiftId,
      committeeId: committee._id,
    });

    if (!shift) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Shift not found" },
        { status: 404 }
      );
    }

    shift.status = "CANCELLED";
    shift.updatedBy = user.id as unknown as typeof shift.updatedBy;
    await shift.save();

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "SHIFT_CANCELLED",
      metadata: {
        shiftId: shift._id.toString(),
        title: shift.title,
      },
    }).catch((err) => console.error("Audit log error:", err));

    return NextResponse.json<ApiResponse>({
      success: true,
      message: "Shift cancelled successfully",
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("DELETE /api/workspaces/[slug]/shifts/[shiftId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to cancel shift" },
      { status: 500 }
    );
  }
}
