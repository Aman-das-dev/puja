import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Event } from "@/models/Event";
import { requireCommitteeMembership } from "@/lib/auth/committee-auth";
import { requireEventAdmin } from "@/lib/auth/event-auth";
import { updateEventSchema } from "@/lib/validation/event";
import { toSafeEvent } from "@/lib/event/event-sanitize";
import { logAuditEvent } from "@/lib/audit/audit-logger";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse, SafeEvent, AuditLogAction } from "@/types";

interface RouteContext {
  params: Promise<{ slug: string; eventId: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { slug, eventId } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid event identifier format" },
        { status: 400 }
      );
    }

    const { committee } = await requireCommitteeMembership(slug);
    await connectToDatabase();

    // Tenant isolation: event MUST belong to this committee
    const event = await Event.findOne({
      _id: eventId,
      committeeId: committee._id,
    });

    if (!event) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Event not found in this committee workspace" },
        { status: 404 }
      );
    }

    const committeeMeta = { name: committee.name, slug: committee.slug };

    return NextResponse.json<ApiResponse<{ event: SafeEvent }>>({
      success: true,
      message: "Event retrieved successfully",
      data: {
        event: toSafeEvent(event, committeeMeta),
      },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { slug, eventId } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid event identifier format" },
        { status: 400 }
      );
    }

    const { user, committee } = await requireEventAdmin(slug);

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimit(
      `event-mutation:${user.id}`,
      30,
      300
    );
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many mutation requests. Please wait a moment.",
        },
        { status: 429 }
      );
    }

    await connectToDatabase();

    // Tenant isolation: ensure event belongs to this committee
    const event = await Event.findOne({
      _id: eventId,
      committeeId: committee._id,
    });

    if (!event) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Event not found in this committee workspace" },
        { status: 404 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const validation = updateEventSchema.safeParse(body);
    if (!validation.success) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of validation.error.issues) {
        const path = issue.path.join(".") || "form";
        if (!fieldErrors[path]) fieldErrors[path] = [];
        fieldErrors[path].push(issue.message);
      }
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Please correct the update errors",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = validation.data;
    const oldStatus = event.status;

    // Apply allowed updates only
    if (data.title !== undefined) event.title = data.title;
    if (data.description !== undefined) event.description = data.description;
    if (data.eventType !== undefined) event.eventType = data.eventType;
    if (data.festivalType !== undefined) event.festivalType = data.festivalType;
    if (data.customFestivalName !== undefined)
      event.customFestivalName = data.customFestivalName || undefined;
    if (data.startDate !== undefined) event.startDate = new Date(data.startDate);
    if (data.endDate !== undefined) event.endDate = new Date(data.endDate);
    if (data.timeZone !== undefined) event.timeZone = data.timeZone;
    if (data.venueName !== undefined) event.venueName = data.venueName;
    if (data.venueAddress !== undefined) event.venueAddress = data.venueAddress;
    if (data.mapUrl !== undefined) event.mapUrl = data.mapUrl || undefined;
    if (data.coverImageUrl !== undefined)
      event.coverImageUrl = data.coverImageUrl || undefined;
    if (data.visibility !== undefined) event.visibility = data.visibility;
    if (data.status !== undefined) event.status = data.status;

    // Enforce endDate >= startDate
    if (event.endDate.getTime() < event.startDate.getTime()) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "End date and time cannot be earlier than start date and time",
          errors: {
            endDate: ["End date and time cannot be earlier than start date and time"],
          },
        },
        { status: 400 }
      );
    }

    event.updatedBy = new mongoose.Types.ObjectId(user.id);
    await event.save();

    // Determine appropriate audit action
    let auditAction: AuditLogAction = "EVENT_UPDATED";
    if (data.status && data.status !== oldStatus) {
      if (data.status === "PUBLISHED") {
        auditAction = "EVENT_PUBLISHED";
      } else if (data.status === "CANCELLED") {
        auditAction = "EVENT_CANCELLED";
      } else if (data.status === "COMPLETED") {
        auditAction = "EVENT_COMPLETED";
      }
    }

    await logAuditEvent({
      userId: user.id,
      committeeId: committee._id.toString(),
      action: auditAction,
      metadata: {
        eventId: event._id.toString(),
        slug: event.slug,
        title: event.title,
        status: event.status,
        visibility: event.visibility,
        updatedFields: Object.keys(data),
      },
      ipAddress: clientIp,
    });

    const committeeMeta = { name: committee.name, slug: committee.slug };

    return NextResponse.json<ApiResponse<{ event: SafeEvent }>>({
      success: true,
      message: "Event updated successfully",
      data: {
        event: toSafeEvent(event, committeeMeta),
      },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  try {
    const { slug, eventId } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid event identifier format" },
        { status: 400 }
      );
    }

    const { user, committee } = await requireEventAdmin(slug);

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimit(
      `event-mutation:${user.id}`,
      20,
      300
    );
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many delete requests. Please wait a moment.",
        },
        { status: 429 }
      );
    }

    await connectToDatabase();

    const event = await Event.findOne({
      _id: eventId,
      committeeId: committee._id,
    });

    if (!event) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Event not found in this committee workspace" },
        { status: 404 }
      );
    }

    const permanentParam = req.nextUrl.searchParams.get("permanent");
    const isPermanent = permanentParam === "true" || event.status === "DRAFT";

    if (isPermanent) {
      await Event.deleteOne({ _id: event._id });

      await logAuditEvent({
        userId: user.id,
        committeeId: committee._id.toString(),
        action: "EVENT_DELETED",
        metadata: {
          eventId: event._id.toString(),
          slug: event.slug,
          title: event.title,
          permanent: true,
        },
        ipAddress: clientIp,
      });

      return NextResponse.json<ApiResponse>({
        success: true,
        message: "Event deleted permanently",
      });
    } else {
      // Soft cancel to retain records and audit history
      event.status = "CANCELLED";
      event.updatedBy = new mongoose.Types.ObjectId(user.id);
      await event.save();

      await logAuditEvent({
        userId: user.id,
        committeeId: committee._id.toString(),
        action: "EVENT_CANCELLED",
        metadata: {
          eventId: event._id.toString(),
          slug: event.slug,
          title: event.title,
          reason: "Cancelled by committee administrator",
        },
        ipAddress: clientIp,
      });

      return NextResponse.json<ApiResponse>({
        success: true,
        message: "Event cancelled successfully",
      });
    }
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}
