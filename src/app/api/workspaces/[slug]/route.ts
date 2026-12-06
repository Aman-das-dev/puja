import { NextRequest, NextResponse } from "next/server";
import {
  requireCommitteeMembership,
  requireCommitteeAdmin,
} from "@/lib/auth/committee-auth";
import { updateWorkspaceSettingsSchema } from "@/lib/validation/workspace";
import { toUserWorkspace } from "@/lib/workspace/workspace-sanitize";
import { logAuditEvent } from "@/lib/audit/audit-logger";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse, UserWorkspace } from "@/types";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { slug } = await context.params;
    const { committee, membership } = await requireCommitteeMembership(slug);

    return NextResponse.json<ApiResponse<{ workspace: UserWorkspace }>>({
      success: true,
      message: "Workspace retrieved successfully",
      data: {
        workspace: toUserWorkspace(committee, membership),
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
    const { slug } = await context.params;
    const { user, committee, membership } = await requireCommitteeAdmin(slug);

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    // Rate limit: 20 updates per 5 minutes per committee
    const rateLimit = await checkRateLimit(
      `workspace-update:${committee._id.toString()}`,
      20,
      300
    );
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many update requests. Please wait a moment.",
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

    const validation = updateWorkspaceSettingsSchema.safeParse(body);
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
          message: "Please correct the settings errors",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = validation.data;

    // Apply allowed updates only (never overwrite createdBy, _id, slug, status, or roles)
    if (data.description !== undefined) committee.description = data.description;
    if (data.city !== undefined) committee.city = data.city;
    if (data.state !== undefined) committee.state = data.state;
    if (data.address !== undefined) committee.address = data.address;
    if (data.contactEmail !== undefined) committee.contactEmail = data.contactEmail;
    if (data.contactPhone !== undefined) committee.contactPhone = data.contactPhone;
    if (data.festivalTypes !== undefined) committee.festivalTypes = data.festivalTypes;
    if (data.customFestivalName !== undefined) committee.customFestivalName = data.customFestivalName;
    if (data.logoUrl !== undefined) committee.logoUrl = data.logoUrl;

    await committee.save();

    // Audit log settings change
    await logAuditEvent({
      userId: user.id,
      committeeId: committee._id.toString(),
      action: "WORKSPACE_SETTINGS_UPDATED",
      metadata: {
        updatedFields: Object.keys(data),
      },
      ipAddress: clientIp,
    });

    return NextResponse.json<ApiResponse<{ workspace: UserWorkspace }>>({
      success: true,
      message: "Workspace settings updated successfully",
      data: {
        workspace: toUserWorkspace(committee, membership),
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
