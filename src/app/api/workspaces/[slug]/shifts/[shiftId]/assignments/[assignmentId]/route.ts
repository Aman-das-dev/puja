import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireVolunteerCoordinator } from "@/lib/auth/volunteer-auth";
import {
  Shift,
  ShiftAssignment,
  AuditLog,
} from "@/models";
import type { ApiResponse } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; shiftId: string; assignmentId: string }>;
}

/**
 * DELETE /api/workspaces/[slug]/shifts/[shiftId]/assignments/[assignmentId]
 * Removes a volunteer from a shift.
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug, shiftId, assignmentId } = await params;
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

    const assignment = await ShiftAssignment.findOne({
      _id: assignmentId,
      shiftId: shift._id,
    });

    if (!assignment) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Shift assignment not found" },
        { status: 404 }
      );
    }

    // Atomic pull from assignedVolunteerIds
    await Shift.updateOne(
      { _id: shift._id },
      {
        $pull: { assignedVolunteerIds: assignment.volunteerId },
        $set: {
          // If shift was FILLED, open it back up
          status: shift.status === "FILLED" ? "OPEN" : shift.status,
        },
      }
    );

    assignment.status = "CANCELLED";
    await assignment.save();

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "VOLUNTEER_UNASSIGNED",
      metadata: {
        shiftId: shift._id.toString(),
        shiftTitle: shift.title,
        volunteerId: assignment.volunteerId.toString(),
        assignmentId: assignment._id.toString(),
      },
    }).catch((err) => console.error("Audit log error:", err));

    return NextResponse.json<ApiResponse>({
      success: true,
      message: "Volunteer removed from shift successfully",
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("DELETE /api/workspaces/[slug]/shifts/[shiftId]/assignments/[assignmentId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to remove volunteer from shift" },
      { status: 500 }
    );
  }
}
