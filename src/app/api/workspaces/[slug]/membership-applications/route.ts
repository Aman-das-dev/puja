import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/authorization";
import { resolveCommittee } from "@/lib/auth/committee-auth";
import {
  submitMembershipApplication,
  listCommitteeApplications,
} from "@/lib/auth/membership-auth";
import { applyMembershipSchema } from "@/lib/validation/membership";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type {
  ApiResponse,
  SafeMembershipApplication,
} from "@/types";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

/**
 * GET: Lists membership applications for the committee.
 * Restricted to active COMMITTEE_ADMIN members.
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    const { slug } = await context.params;
    const url = new URL(req.url);
    const statusFilter = url.searchParams.get("status") || undefined;

    const applications = await listCommitteeApplications(
      user,
      slug,
      statusFilter
    );

    return NextResponse.json<ApiResponse<{ applications: SafeMembershipApplication[] }>>({
      success: true,
      message: "Applications retrieved successfully",
      data: { applications },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}

/**
 * POST: Submits a new membership application for the committee.
 * Open to authenticated, verified, active users who are not yet members.
 */
export async function POST(req: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (
      user.accountStatus === "PENDING_EMAIL_VERIFICATION" ||
      !user.emailVerifiedAt
    ) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Please verify your email address before applying for membership",
        },
        { status: 403 }
      );
    }

    if (user.accountStatus === "SUSPENDED") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Account is suspended" },
        { status: 403 }
      );
    }

    const { slug } = await context.params;
    const committee = await resolveCommittee(slug);
    if (!committee) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Committee workspace not found" },
        { status: 404 }
      );
    }

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    // Rate limit: 10 application submissions per hour per user/IP
    const rateLimit = await checkRateLimit(
      `apply:${user.id}:${committee._id.toString()}`,
      10,
      3600
    );
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many application requests. Please wait a while.",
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

    const validation = applyMembershipSchema.safeParse(body);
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
          message: "Please correct the application errors",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const userAgent = req.headers.get("user-agent") || undefined;

    const application = await submitMembershipApplication(
      user,
      committee,
      validation.data,
      clientIp,
      userAgent
    );

    return NextResponse.json<ApiResponse<{ application: SafeMembershipApplication }>>(
      {
        success: true,
        message: "Membership application submitted successfully",
        data: { application },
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
