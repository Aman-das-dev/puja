import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import {
  requireVolunteerCoordinator,
  getVolunteerContext,
} from "@/lib/auth/volunteer-auth";
import {
  Shift,
  ShiftAssignment,
  Event,
  User,
  AuditLog,
  type IShift,
  type IShiftAssignment,
} from "@/models";
import { createShiftSchema } from "@/lib/validation/volunteer";
import { toSafeShift, toSafeShiftAssignment } from "@/lib/volunteer/volunteer-sanitize";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse, SafeShift } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

/**
 * GET /api/workspaces/[slug]/shifts
 * Lists shifts for a committee workspace.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug } = await params;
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

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const eventId = searchParams.get("eventId");
    const responsibility = searchParams.get("responsibility");
    const myShifts = searchParams.get("myShifts") === "true";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "50", 10)));
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = { committeeId: committee._id };

    if (myShifts) {
      query.assignedVolunteerIds = user.id;
    }

    if (status && ["OPEN", "FILLED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].includes(status)) {
      query.status = status;
    }

    if (eventId) {
      query.eventId = eventId;
    }

    if (responsibility) {
      query.responsibility = { $regex: responsibility, $options: "i" };
    }

    const [shifts, total] = await Promise.all([
      Shift.find(query)
        .sort({ startDate: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Shift.countDocuments(query),
    ]);

    const eventIds = Array.from(
      new Set(
        shifts
          .map((s) => s.eventId?.toString())
          .filter((id): id is string => Boolean(id))
      )
    );
    const creatorIds = Array.from(new Set(shifts.map((s) => s.createdBy.toString())));
    const shiftIds = shifts.map((s) => s._id);

    const [events, creators, assignments] = await Promise.all([
      Event.find({ _id: { $in: eventIds } }, { title: 1 }).lean(),
      User.find({ _id: { $in: creatorIds } }, { name: 1 }).lean(),
      ShiftAssignment.find({ shiftId: { $in: shiftIds }, status: "ASSIGNED" }).lean(),
    ]);

    const eventMap = new Map(events.map((e) => [e._id.toString(), e]));
    const creatorMap = new Map(creators.map((c) => [c._id.toString(), c]));

    // Fetch user details for shift assignments
    const assignedUserIds = Array.from(new Set(assignments.map((a) => a.volunteerId.toString())));
    const assignedUsers = await User.find(
      { _id: { $in: assignedUserIds } },
      { name: 1, email: 1, phone: 1 }
    ).lean();
    const assignedUserMap = new Map(assignedUsers.map((u) => [u._id.toString(), u]));

    const assignmentsByShift = new Map<string, typeof assignments>();
    for (const a of assignments) {
      const sId = a.shiftId.toString();
      if (!assignmentsByShift.has(sId)) {
        assignmentsByShift.set(sId, []);
      }
      assignmentsByShift.get(sId)!.push(a);
    }

    const safeShifts: SafeShift[] = shifts.map((shift) => {
      const e = shift.eventId ? eventMap.get(shift.eventId.toString()) : undefined;
      const c = creatorMap.get(shift.createdBy.toString());
      const rawAssignments = assignmentsByShift.get(shift._id.toString()) || [];

      const safeAssignments = rawAssignments.map((a) => {
        const u = assignedUserMap.get(a.volunteerId.toString());
        return toSafeShiftAssignment(
          a as unknown as IShiftAssignment,
          shift.title,
          u?.name,
          u?.email,
          u?.phone
        );
      });

      return toSafeShift(
        shift as unknown as IShift,
        committee.name,
        committee.slug,
        e?.title,
        c?.name,
        safeAssignments
      );
    });

    return NextResponse.json<
      ApiResponse<{
        shifts: SafeShift[];
        pagination: { page: number; limit: number; total: number; pages: number };
      }>
    >({
      success: true,
      message: "Shifts retrieved successfully",
      data: {
        shifts: safeShifts,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("GET /api/workspaces/[slug]/shifts error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve shifts" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[slug]/shifts
 * Creates a new shift.
 * Only authorized coordinators or committee admins can create shifts.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug } = await params;
    const { user, committee } = await requireVolunteerCoordinator(slug);

    const rateLimit = await checkRateLimit(
      `shift-create:${user.id}:${slug}`,
      20,
      60 * 1000
    );
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Too many shift creation requests. Please slow down." },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = createShiftSchema.safeParse(body);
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
      title,
      responsibility,
      description,
      startDate,
      endDate,
      timeZone,
      venue,
      requiredVolunteers,
      eventId,
    } = parseResult.data;

    await connectToDatabase();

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

    const shift = await Shift.create({
      committeeId: committee._id,
      eventId: eventId || undefined,
      title,
      responsibility,
      description,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      timeZone,
      venue,
      requiredVolunteers,
      assignedVolunteerIds: [],
      status: "OPEN",
      createdBy: user.id,
    });

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "SHIFT_CREATED",
      metadata: {
        shiftId: shift._id.toString(),
        title,
        responsibility,
        startDate,
        endDate,
        requiredVolunteers,
      },
    }).catch((err) => console.error("Audit log error:", err));

    const safeShift = toSafeShift(
      shift,
      committee.name,
      committee.slug,
      eventTitle,
      user.name,
      []
    );

    return NextResponse.json<ApiResponse<SafeShift>>(
      {
        success: true,
        message: "Shift created successfully",
        data: safeShift,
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
    console.error("POST /api/workspaces/[slug]/shifts error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to create shift" },
      { status: 500 }
    );
  }
}
