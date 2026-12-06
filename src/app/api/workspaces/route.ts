import { NextRequest, NextResponse } from "next/server";
import { requireVerifiedUser } from "@/lib/auth/authorization";
import { listUserWorkspaces } from "@/lib/auth/committee-auth";
import { createCommitteeWorkspace } from "@/lib/workspace/create-workspace";
import { createWorkspaceSchema } from "@/lib/validation/workspace";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse, UserWorkspace } from "@/types";

export async function GET() {
  try {
    const user = await requireVerifiedUser();
    const workspaces = await listUserWorkspaces(user.id);

    return NextResponse.json<ApiResponse<{ workspaces: UserWorkspace[] }>>({
      success: true,
      message: "Workspaces retrieved successfully",
      data: { workspaces },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireVerifiedUser();

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    // Rate limit: 10 workspace creations per hour per user
    const rateLimit = await checkRateLimit(`workspace-create:${user.id}`, 10, 3600);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Workspace creation rate limit exceeded. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": rateLimit.retryAfterSeconds.toString() },
        }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const validation = createWorkspaceSchema.safeParse(body);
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
          message: "Please correct the errors in the form",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await createCommitteeWorkspace(
      validation.data,
      user,
      clientIp
    );

    return NextResponse.json<ApiResponse<{ workspace: UserWorkspace }>>(
      {
        success: true,
        message: "Committee workspace created successfully",
        data: { workspace: result.workspace },
      },
      { status: 201 }
    );
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: (error as Error).message || "Failed to create workspace",
      },
      { status }
    );
  }
}
