import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireVolunteerCoordinator } from "@/lib/auth/volunteer-auth";
import {
  Shift,
  ShiftAssignment,
  CommitteeMembership,
  User,
  AuditLog,
} from "@/models";
import { assignShiftSchema } from "@/lib/validation/volunteer";
import { toSafeShiftAssignment } from "@/lib/volunteer/volunteer-sanitize";
import { sendShiftAssignedEmail } from "@/lib/email/email-service";
import { sendNotification } from "@/lib/notifications/notification-service";
import type { ApiResponse, SafeShiftAssignment } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; shiftId: string }>;
}

/**
 * POST /api/workspaces/[slug]/shifts/[shiftId]/assignments
 * Assigns an approved volunteer to a shift.
 * Atomic capacity enforcement and server-side overlap detection.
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

    const parseResult = assignShiftSchema.safeParse(body);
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

    const { volunteerId } = parseResult.data;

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

    if (shift.status === "CANCELLED" || shift.status === "COMPLETED") {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: `Cannot assign volunteers to a shift that is ${shift.status.toLowerCase()}`,
        },
        { status: 400 }
      );
    }

    // Verify volunteer belongs to this committee
    const targetMembership = await CommitteeMembership.findOne({
      userId: volunteerId,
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

    // Check duplicate assignment
    const alreadyAssigned = (shift.assignedVolunteerIds || []).some(
      (id) => id.toString() === volunteerId
    );
    if (alreadyAssigned) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Volunteer is already assigned to this shift" },
        { status: 409 }
      );
    }

    // Check capacity
    if (shift.assignedVolunteerIds.length >= shift.requiredVolunteers) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Shift has already reached full volunteer capacity" },
        { status: 400 }
      );
    }

    // Check for overlapping active shifts for this volunteer in the committee
    const overlappingShift = await Shift.findOne({
      committeeId: committee._id,
      _id: { $ne: shift._id },
      assignedVolunteerIds: volunteerId,
      status: { $in: ["OPEN", "FILLED", "IN_PROGRESS"] },
      startDate: { $lt: shift.endDate },
      endDate: { $gt: shift.startDate },
    }).lean();

    if (overlappingShift) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: `Scheduling conflict: Volunteer is already assigned to overlapping shift "${overlappingShift.title}"`,
        },
        { status: 409 }
      );
    }

    // Atomic assignment using conditional findOneAndUpdate
    const updatedShift = await Shift.findOneAndUpdate(
      {
        _id: shift._id,
        committeeId: committee._id,
        status: { $in: ["OPEN", "FILLED"] },
        assignedVolunteerIds: { $ne: volunteerId },
        $expr: {
          $lt: [{ $size: "$assignedVolunteerIds" }, "$requiredVolunteers"],
        },
      },
      {
        $push: { assignedVolunteerIds: volunteerId },
      },
      { new: true }
    );

    if (!updatedShift) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message:
            "Could not assign volunteer: Shift may be full, cancelled, or already assigned.",
        },
        { status: 409 }
      );
    }

    // Update status to FILLED if full capacity reached
    if (updatedShift.assignedVolunteerIds.length >= updatedShift.requiredVolunteers) {
      updatedShift.status = "FILLED";
      await updatedShift.save();
    }

    // Upsert or create ShiftAssignment document
    const assignment = await ShiftAssignment.findOneAndUpdate(
      {
        shiftId: shift._id,
        volunteerId,
      },
      {
        committeeId: committee._id,
        status: "ASSIGNED",
        assignedBy: user.id,
        assignedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "VOLUNTEER_ASSIGNED",
      metadata: {
        shiftId: shift._id.toString(),
        shiftTitle: shift.title,
        volunteerId,
        assignmentId: assignment._id.toString(),
      },
    }).catch((err) => console.error("Audit log error:", err));

    const targetUser = await User.findById(volunteerId).lean();

    if (targetUser) {
      sendShiftAssignedEmail(
        targetUser.email,
        targetUser.name,
        committee.name,
        shift.title,
        shift.startDate.toLocaleString("en-IN", { timeZone: shift.timeZone }),
        shift.venue
      ).catch((err) => console.error("Email notification error:", err));

      sendNotification({
        recipientUserId: volunteerId,
        committeeId: committee._id.toString(),
        category: "VOLUNTEER",
        title: "New Shift Assignment",
        message: `You have been assigned to shift "${shift.title}" at ${committee.name}.`,
        destinationPath: `/workspaces/${slug}/shifts`,
        deduplicationKey: `shift-assigned-${assignment._id.toString()}`,
        metadata: {
          shiftId: shift._id.toString(),
          assignmentId: assignment._id.toString(),
        },
      }).catch((err) => console.error("Notification error:", err));
    }

    const safeAssignment = toSafeShiftAssignment(
      assignment,
      shift.title,
      targetUser?.name,
      targetUser?.email,
      targetUser?.phone,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeShiftAssignment>>(
      {
        success: true,
        message: "Volunteer assigned to shift successfully",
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
    console.error("POST /api/workspaces/[slug]/shifts/[shiftId]/assignments error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to assign volunteer to shift" },
      { status: 500 }
    );
  }
}
