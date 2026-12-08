import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireVolunteerCoordinator } from "@/lib/auth/volunteer-auth";
import {
  Shift,
  ShiftAttendance,
  User,
  AuditLog,
} from "@/models";
import { updateAttendanceSchema } from "@/lib/validation/volunteer";
import { toSafeShiftAttendance } from "@/lib/volunteer/volunteer-sanitize";
import type { ApiResponse, SafeShiftAttendance } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; shiftId: string; attendanceId: string }>;
}

/**
 * PATCH /api/workspaces/[slug]/shifts/[shiftId]/attendance/[attendanceId]
 * Updates an attendance record.
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug, shiftId, attendanceId } = await params;
    const { user, committee } = await requireVolunteerCoordinator(slug);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = updateAttendanceSchema.safeParse(body);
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

    const attendance = await ShiftAttendance.findOne({
      _id: attendanceId,
      shiftId: shift._id,
      committeeId: committee._id,
    });

    if (!attendance) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Attendance record not found" },
        { status: 404 }
      );
    }

    const {
      attendanceStatus,
      checkInTime,
      checkOutTime,
      notes,
    } = parseResult.data;

    const previousStatus = attendance.attendanceStatus;

    if (attendanceStatus) attendance.attendanceStatus = attendanceStatus;
    if (checkInTime !== undefined) {
      attendance.checkInTime = checkInTime ? new Date(checkInTime) : undefined;
    }
    if (checkOutTime !== undefined) {
      attendance.checkOutTime = checkOutTime ? new Date(checkOutTime) : undefined;
    }
    if (notes !== undefined) attendance.notes = notes || undefined;

    // Cross-validate existing or updated times
    if (attendance.checkInTime && attendance.checkOutTime) {
      if (attendance.checkOutTime.getTime() < attendance.checkInTime.getTime()) {
        return NextResponse.json<ApiResponse>(
          {
            success: false,
            message: "Check-out time cannot be earlier than check-in time",
          },
          { status: 400 }
        );
      }
    }

    await attendance.save();

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "ATTENDANCE_UPDATED",
      metadata: {
        shiftId: shift._id.toString(),
        attendanceId: attendance._id.toString(),
        volunteerId: attendance.volunteerId.toString(),
        previousStatus,
        newStatus: attendance.attendanceStatus,
      },
    }).catch((err) => console.error("Audit log error:", err));

    const targetUser = await User.findById(attendance.volunteerId).lean();

    const safeRecord = toSafeShiftAttendance(
      attendance,
      shift.title,
      targetUser?.name,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeShiftAttendance>>({
      success: true,
      message: "Attendance updated successfully",
      data: safeRecord,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("PATCH /api/workspaces/[slug]/shifts/[shiftId]/attendance/[attendanceId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to update attendance record" },
      { status: 500 }
    );
  }
}
