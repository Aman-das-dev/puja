import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import type { ApiResponse, SafeUser } from "@/types";

export async function GET() {
  try {
    const context = await getAuthenticatedContext();

    if (!context) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    return NextResponse.json<ApiResponse<{ user: SafeUser }>>({
      success: true,
      message: "User authenticated",
      data: { user: context.user },
    });
  } catch (error) {
    if (typeof error === "object" && error !== null && "digest" in error) {
      throw error;
    }
    console.error("❌ /api/auth/me error:", (error as Error).message);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve user profile" },
      { status: 500 }
    );
  }
}
