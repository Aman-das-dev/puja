import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Event } from "@/models/Event";
import { requireCommitteeMembership } from "@/lib/auth/committee-auth";
import { requireEventAdmin } from "@/lib/auth/event-auth";
import {
  createEventSchema,
  eventQuerySchema,
} from "@/lib/validation/event";
import { generateUniqueEventSlug } from "@/lib/event/event-slug";
import { toSafeEvent } from "@/lib/event/event-sanitize";
import { logAuditEvent } from "@/lib/audit/audit-logger";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse, SafeEvent } from "@/types";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const { committee } = await requireCommitteeMembership(slug);

    await connectToDatabase();

    const searchParams = req.nextUrl.searchParams;
    const queryValidation = eventQuerySchema.safeParse({
      status: searchParams.get("status") || undefined,
      eventType: searchParams.get("eventType") || undefined,
      festivalType: searchParams.get("festivalType") || undefined,
      search: searchParams.get("search") || undefined,
      timeFilter: searchParams.get("timeFilter") || "all",
      page: searchParams.get("page") || undefined,
      limit: searchParams.get("limit") || undefined,
    });

    if (!queryValidation.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid query parameters" },
        { status: 400 }
      );
    }

    const {
      status,
      eventType,
      festivalType,
      search,
      timeFilter,
      page,
      limit,
    } = queryValidation.data;

    // Build committee-isolated query
    const filter: Record<string, unknown> = {
      committeeId: committee._id,
    };

    if (status) {
      filter.status = status;
    }
    if (eventType) {
      filter.eventType = eventType;
    }
    if (festivalType) {
      filter.festivalType = festivalType;
    }
    if (search) {
      filter.title = { $regex: search, $options: "i" };
    }

    const now = new Date();
    if (timeFilter === "upcoming") {
      filter.endDate = { $gte: now };
    } else if (timeFilter === "past") {
      filter.endDate = { $lt: now };
    }

    const sortOrder = timeFilter === "past" ? -1 : 1;
    const skip = (page - 1) * limit;

    const [events, total] = await Promise.all([
      Event.find(filter)
        .sort({ startDate: sortOrder })
        .skip(skip)
        .limit(limit),
      Event.countDocuments(filter),
    ]);

    const committeeMeta = { name: committee.name, slug: committee.slug };
    const safeEvents = events.map((e) => toSafeEvent(e, committeeMeta));

    return NextResponse.json<
      ApiResponse<{
        events: SafeEvent[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>
    >({
      success: true,
      message: "Events retrieved successfully",
      data: {
        events: safeEvents,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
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

export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const { user, committee } = await requireEventAdmin(slug);

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    // Rate limit: 20 creations per 5 minutes per user
    const rateLimit = await checkRateLimit(
      `event-create:${user.id}`,
      20,
      300
    );
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many event creation requests. Please try again shortly.",
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const validation = createEventSchema.safeParse(body);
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
          message: "Please correct the event validation errors",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = validation.data;
    await connectToDatabase();

    const eventSlug = await generateUniqueEventSlug(data.title);

    const event = await Event.create({
      committeeId: committee._id,
      title: data.title,
      slug: eventSlug,
      description: data.description,
      eventType: data.eventType,
      festivalType: data.festivalType,
      customFestivalName: data.customFestivalName || undefined,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      timeZone: data.timeZone || "Asia/Kolkata",
      venueName: data.venueName,
      venueAddress: data.venueAddress,
      mapUrl: data.mapUrl || undefined,
      coverImageUrl: data.coverImageUrl || undefined,
      visibility: data.visibility || "PUBLIC",
      status: data.status || "DRAFT",
      createdBy: user.id,
      updatedBy: user.id,
    });

    // Immutable audit logging
    await logAuditEvent({
      userId: user.id,
      committeeId: committee._id.toString(),
      action: "EVENT_CREATED",
      metadata: {
        eventId: event._id.toString(),
        title: event.title,
        slug: event.slug,
        eventType: event.eventType,
        festivalType: event.festivalType,
        visibility: event.visibility,
        status: event.status,
      },
      ipAddress: clientIp,
    });

    const committeeMeta = { name: committee.name, slug: committee.slug };

    return NextResponse.json<ApiResponse<{ event: SafeEvent }>>(
      {
        success: true,
        message: "Event created successfully",
        data: {
          event: toSafeEvent(event, committeeMeta),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}
