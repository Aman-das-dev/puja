import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { resolveCommittee } from "@/lib/auth/committee-auth";
import { getVolunteerContext } from "@/lib/auth/volunteer-auth";
import {
  CommitteeMembership,
  VolunteerAssignment,
  User,
  Event,
} from "@/models";
import { toSafeVolunteerAssignment } from "@/lib/volunteer/volunteer-sanitize";
import type { ApiResponse, SafeVolunteerAssignment } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

/**
 * GET /api/workspaces/[slug]/volunteers
 * Lists volunteers and their general assignments.
 * Coordinators see all volunteers in the committee.
 * Volunteers see only their own assignments.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const { slug } = await params;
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

    const query: Record<string, unknown> = { committeeId: committee._id };

    if (!isCoordinator) {
      // Non-coordinators only see their own assignments
      query.userId = user.id;
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    if (status && ["ACTIVE", "INACTIVE", "COMPLETED"].includes(status)) {
      query.status = status;
    }

    const assignments = await VolunteerAssignment.find(query)
      .sort({ assignedAt: -1 })
      .lean();

    const userIds = Array.from(new Set(assignments.map((a) => a.userId.toString())));
    const assignerIds = Array.from(new Set(assignments.map((a) => a.assignedBy.toString())));
    const eventIds = Array.from(
      new Set(
        assignments
          .map((a) => a.eventId?.toString())
          .filter((id): id is string => Boolean(id))
      )
    );

    const [users, assigners, events] = await Promise.all([
      User.find({ _id: { $in: userIds } }, { name: 1, email: 1, phone: 1 }).lean(),
      User.find({ _id: { $in: assignerIds } }, { name: 1 }).lean(),
      Event.find({ _id: { $in: eventIds } }, { title: 1 }).lean(),
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const assignerMap = new Map(assigners.map((a) => [a._id.toString(), a]));
    const eventMap = new Map(events.map((e) => [e._id.toString(), e]));

    const safeAssignments: SafeVolunteerAssignment[] = assignments.map((a) => {
      const u = userMap.get(a.userId.toString());
      const as = assignerMap.get(a.assignedBy.toString());
      const ev = a.eventId ? eventMap.get(a.eventId.toString()) : undefined;

      return toSafeVolunteerAssignment(
        a as any,
        committee.name,
        committee.slug,
        u?.name,
        u?.email,
        u?.phone,
        ev?.title,
        as?.name
      );
    });

    // If coordinator, also fetch list of approved committee volunteers who can be assigned
    let approvedVolunteers: Array<{ id: string; name: string; email: string; phone?: string; role: string }> = [];
    if (isCoordinator) {
      const memberships = await CommitteeMembership.find({
        committeeId: committee._id,
        status: "ACTIVE",
      }).lean();

      const memberUserIds = memberships.map((m) => m.userId.toString());
      const memberUsers = await User.find(
        { _id: { $in: memberUserIds } },
        { name: 1, email: 1, phone: 1 }
      ).lean();

      const memberUserMap = new Map(memberUsers.map((u) => [u._id.toString(), u]));
      approvedVolunteers = memberships.map((m) => {
        const u = memberUserMap.get(m.userId.toString());
        return {
          id: m.userId.toString(),
          name: u?.name || "Unknown Volunteer",
          email: u?.email || "",
          phone: u?.phone,
          role: m.role,
        };
      });
    }

    return NextResponse.json<
      ApiResponse<{
        assignments: SafeVolunteerAssignment[];
        volunteers?: Array<{ id: string; name: string; email: string; phone?: string; role: string }>;
      }>
    >({
      success: true,
      message: "Volunteers retrieved successfully",
      data: {
        assignments: safeAssignments,
        volunteers: isCoordinator ? approvedVolunteers : undefined,
      },
    });
  } catch (error) {
    console.error("GET /api/workspaces/[slug]/volunteers error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve volunteer records" },
      { status: 500 }
    );
  }
}
