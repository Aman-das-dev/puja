import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import {
  requireVolunteerCoordinator,
  getVolunteerContext,
} from "@/lib/auth/volunteer-auth";
import {
  Shift,
  ShiftAttendance,
  User,
  AuditLog,
  type IShiftAttendance,
} from "@/models";
import { recordAttendanceSchema } from "@/lib/validation/volunteer";
import { toSafeShiftAttendance } from "@/lib/volunteer/volunteer-sanitize";
import type { ApiResponse, SafeShiftAttendance } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; shiftId: string }>;
}

/**
 * GET /api/workspaces/[slug]/shifts/[shiftId]/attendance
 * Lists attendance records for a shift.
 * Coordinators see all records; volunteers see only their own.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug, shiftId } = await params;
    const { user, committee, isCoordinator } = await getVolunteerContext(slug);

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

    const query: Record<string, unknown> = {
      shiftId: shift._id,
      committeeId: committee._id,
    };

    if (!isCoordinator) {
      query.volunteerId = user.id;
    }

    const records = await ShiftAttendance.find(query)
      .sort({ createdAt: -1 })
      .lean();

    const volunteerIds = records.map((r) => r.volunteerId.toString());
    const recordedByIds = records.map((r) => r.recordedBy.toString());
    const userIds = Array.from(new Set([...volunteerIds, ...recordedByIds]));

    const users = await User.find(
      { _id: { $in: userIds } },
      { name: 1, email: 1 }
    ).lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));

    const safeRecords: SafeShiftAttendance[] = records.map((rec) => {
      const v = userMap.get(rec.volunteerId.toString());
      const r = userMap.get(rec.recordedBy.toString());
      return toSafeShiftAttendance(
        rec as unknown as IShiftAttendance,
        shift.title,
        v?.name,
        r?.name
      );
    });

    return NextResponse.json<ApiResponse<SafeShiftAttendance[]>>({
      success: true,
      message: "Attendance records retrieved successfully",
      data: safeRecords,
    });
  } catch (error) {
    console.error("GET /api/workspaces/[slug]/shifts/[shiftId]/attendance error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve attendance records" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[slug]/shifts/[shiftId]/attendance
 * Records or updates attendance for a volunteer in a shift.
 * Only authorized coordinators or committee admins can record attendance.
 */
export async function POST(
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

    const parseResult = recordAttendanceSchema.safeParse(body);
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

    const {
      volunteerId,
      attendanceStatus,
      checkInTime,
      checkOutTime,
      notes,
    } = parseResult.data;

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

    // Verify volunteer belongs to this shift
    const isAssigned = (shift.assignedVolunteerIds || []).some(
      (id) => id.toString() === volunteerId
    );
    if (!isAssigned) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Volunteer is not assigned to this shift",
        },
        { status: 400 }
      );
    }

    // Prevent duplicate attendance record
    const existing = await ShiftAttendance.findOne({
      shiftId: shift._id,
      volunteerId,
    });

    if (existing) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Attendance record already exists for this volunteer in this shift. Use PATCH to update.",
        },
        { status: 409 }
      );
    }

    const record = await ShiftAttendance.create({
      shiftId: shift._id,
      committeeId: committee._id,
      volunteerId,
      attendanceStatus,
      checkInTime: checkInTime ? new Date(checkInTime) : undefined,
      checkOutTime: checkOutTime ? new Date(checkOutTime) : undefined,
      recordedBy: user.id,
      notes: notes || undefined,
    });

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "ATTENDANCE_RECORDED",
      metadata: {
        shiftId: shift._id.toString(),
        volunteerId,
        attendanceStatus,
        attendanceId: record._id.toString(),
      },
    }).catch((err) => console.error("Audit log error:", err));

    const targetUser = await User.findById(volunteerId).lean();

    const safeRecord = toSafeShiftAttendance(
      record,
      shift.title,
      targetUser?.name,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeShiftAttendance>>(
      {
        success: true,
        message: "Attendance recorded successfully",
        data: safeRecord,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const err = error as { status?: number; code?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }

    if (err?.code === 11000) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Attendance record already exists for this volunteer in this shift" },
        { status: 409 }
      );
    }

    console.error("POST /api/workspaces/[slug]/shifts/[shiftId]/attendance error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to record attendance" },
      { status: 500 }
    );
  }
}
