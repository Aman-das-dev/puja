import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { resolveCommittee } from "@/lib/auth/committee-auth";
import { getVolunteerContext } from "@/lib/auth/volunteer-auth";
import { requireVerifiedUser } from "@/lib/auth/authorization";
import {
  VolunteerApplication,
  User,
  Event,
  AuditLog,
  type IVolunteerApplication,
} from "@/models";
import { createVolunteerApplicationSchema } from "@/lib/validation/volunteer";
import { toSafeVolunteerApplication } from "@/lib/volunteer/volunteer-sanitize";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse, SafeVolunteerApplication } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

/**
 * GET /api/workspaces/[slug]/volunteer-applications
 * Lists volunteer applications.
 * Coordinators see all applications for this committee.
 * Non-coordinators see only their own applications for this committee.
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

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const eventId = searchParams.get("eventId");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = { committeeId: committee._id };

    if (!isCoordinator) {
      // Non-coordinators only see their own applications
      query.userId = user.id;
    }

    if (status && ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"].includes(status)) {
      query.status = status;
    }

    if (eventId) {
      query.eventId = eventId;
    }

    const [applications, total] = await Promise.all([
      VolunteerApplication.find(query)
        .sort({ submittedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      VolunteerApplication.countDocuments(query),
    ]);

    // Fetch user and event details
    const userIds = Array.from(new Set(applications.map((a) => a.userId.toString())));
    const reviewerIds = Array.from(
      new Set(
        applications
          .map((a) => a.reviewedBy?.toString())
          .filter((id): id is string => Boolean(id))
      )
    );
    const eventIds = Array.from(
      new Set(
        applications
          .map((a) => a.eventId?.toString())
          .filter((id): id is string => Boolean(id))
      )
    );

    const [users, reviewers, events] = await Promise.all([
      User.find({ _id: { $in: userIds } }, { name: 1, email: 1, phone: 1 }).lean(),
      User.find({ _id: { $in: reviewerIds } }, { name: 1 }).lean(),
      Event.find({ _id: { $in: eventIds } }, { title: 1 }).lean(),
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const reviewerMap = new Map(reviewers.map((r) => [r._id.toString(), r]));
    const eventMap = new Map(events.map((e) => [e._id.toString(), e]));

    const safeApplications: SafeVolunteerApplication[] = applications.map((app) => {
      const u = userMap.get(app.userId.toString());
      const r = app.reviewedBy ? reviewerMap.get(app.reviewedBy.toString()) : undefined;
      const e = app.eventId ? eventMap.get(app.eventId.toString()) : undefined;

      return toSafeVolunteerApplication(
        app as unknown as IVolunteerApplication,
        committee.name,
        committee.slug,
        u?.name,
        u?.email,
        u?.phone,
        e?.title,
        r?.name
      );
    });

    return NextResponse.json<
      ApiResponse<{
        applications: SafeVolunteerApplication[];
        pagination: { page: number; limit: number; total: number; pages: number };
      }>
    >({
      success: true,
      message: "Volunteer applications retrieved successfully",
      data: {
        applications: safeApplications,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("GET /api/workspaces/[slug]/volunteer-applications error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve volunteer applications" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[slug]/volunteer-applications
 * Submits a volunteer application for a committee workspace.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const user = await requireVerifiedUser();
    const { slug } = await params;

    const rateLimit = await checkRateLimit(
      `volunteer-apply:${user.id}:${slug}`,
      10,
      60 * 1000
    );
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Too many application requests. Please slow down." },
        { status: 429 }
      );
    }

    const committee = await resolveCommittee(slug);
    if (!committee) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Committee workspace not found" },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = createVolunteerApplicationSchema.safeParse(body);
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

    const { areasOfInterest, skills, availabilityNotes, eventId } = parseResult.data;

    await connectToDatabase();

    // Check optional event belongs to this committee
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
    }

    // Check for existing pending application for this user and committee
    const existingPending = await VolunteerApplication.findOne({
      userId: user.id,
      committeeId: committee._id,
      status: "PENDING",
    });

    if (existingPending) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message:
            "You already have an active pending volunteer application for this committee.",
        },
        { status: 409 }
      );
    }

    const application = await VolunteerApplication.create({
      userId: user.id,
      committeeId: committee._id,
      eventId: eventId || undefined,
      areasOfInterest,
      skills: skills || undefined,
      availabilityNotes: availabilityNotes || undefined,
      status: "PENDING",
      submittedAt: new Date(),
    });

    // Record audit log
    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "VOLUNTEER_APPLICATION_SUBMITTED",
      metadata: {
        applicationId: application._id.toString(),
        areasOfInterest,
        eventId,
      },
    }).catch((err) => console.error("Audit log error:", err));

    const safeApplication = toSafeVolunteerApplication(
      application,
      committee.name,
      committee.slug,
      user.name,
      user.email,
      user.phone
    );

    return NextResponse.json<ApiResponse<SafeVolunteerApplication>>(
      {
        success: true,
        message: "Volunteer application submitted successfully",
        data: safeApplication,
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

    // Handle MongoDB duplicate key error from unique partial index
    if (err?.code === 11000) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message:
            "You already have an active pending volunteer application for this committee.",
        },
        { status: 409 }
      );
    }

    console.error("POST /api/workspaces/[slug]/volunteer-applications error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to submit volunteer application" },
      { status: 500 }
    );
  }
}
