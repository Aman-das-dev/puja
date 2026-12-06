import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/authorization";
import { reviewMembershipApplication } from "@/lib/auth/membership-auth";
import { reviewApplicationSchema } from "@/lib/validation/membership";
import type {
  ApiResponse,
  SafeMembershipApplication,
  SafeMembership,
} from "@/types";

interface RouteContext {
  params: Promise<{ slug: string; applicationId: string }>;
}

/**
 * PATCH: Reviews an application (APPROVE or REJECT).
 * Restricted to active COMMITTEE_ADMIN members of this committee.
 * Strictly prevents self-approval and cross-committee tampering.
 */
export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    const { slug, applicationId } = await context.params;

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const validation = reviewApplicationSchema.safeParse(body);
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
          message: "Please correct review errors",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || undefined;

    const result = await reviewMembershipApplication(
      user,
      slug,
      applicationId,
      validation.data.action,
      validation.data.reviewNote,
      clientIp,
      userAgent
    );

    return NextResponse.json<
      ApiResponse<{
        application: SafeMembershipApplication;
        membership?: SafeMembership;
      }>
    >({
      success: true,
      message: `Membership application has been ${validation.data.action === "APPROVE" ? "approved" : "rejected"}.`,
      data: result,
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}
