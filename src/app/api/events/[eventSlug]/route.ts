import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Event } from "@/models/Event";
import { Committee } from "@/models/Committee";
import { toPublicEvent } from "@/lib/event/event-sanitize";
import type { ApiResponse, PublicEvent } from "@/types";

interface RouteContext {
  params: Promise<{ eventSlug: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { eventSlug } = await context.params;

    if (!eventSlug || typeof eventSlug !== "string") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid event slug" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    // Query for public, non-draft events only
    const event = await Event.findOne({
      slug: eventSlug.toLowerCase().trim(),
      visibility: "PUBLIC",
      status: { $in: ["PUBLISHED", "CANCELLED", "COMPLETED"] },
    });

    if (!event) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Event not found or is not publicly accessible",
        },
        { status: 404 }
      );
    }

    // Fetch committee information for public metadata
    const committee = await Committee.findOne({
      _id: event.committeeId,
      status: "ACTIVE",
    });

    if (!committee) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Host committee is not active" },
        { status: 404 }
      );
    }

    const publicEvent = toPublicEvent(event, {
      name: committee.name,
      slug: committee.slug,
    });

    return NextResponse.json<ApiResponse<{ event: PublicEvent }>>({
      success: true,
      message: "Public event retrieved successfully",
      data: {
        event: publicEvent,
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
