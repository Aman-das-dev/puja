import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { User, OneTimeToken } from "@/models";
import { resetPasswordSchema } from "@/lib/validation/auth";
import { hashToken } from "@/lib/auth/tokens";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllUserSessions, destroySession } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimit(`reset-ip:${clientIp}`, 10, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many password reset attempts. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": rateLimit.retryAfterSeconds.toString() },
        }
      );
    }

    const body = await req.json().catch(() => null);
    const validation = resetPasswordSchema.safeParse(body);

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
          message: "Please ensure your new password satisfies all requirements.",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const { token, password } = validation.data;
    const tokenHash = hashToken(token);

    await connectToDatabase();
    const now = new Date();

    // Atomically find and consume token to prevent replay
    const consumedToken = await OneTimeToken.findOneAndUpdate(
      {
        tokenHash,
        purpose: "PASSWORD_RESET",
        consumedAt: null,
        expiresAt: { $gt: now },
      },
      {
        $set: { consumedAt: now },
      },
      { returnDocument: "after" }
    );

    if (!consumedToken) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message:
            "This password reset link is invalid, has expired, or has already been used.",
        },
        { status: 400 }
      );
    }

    const user = await User.findById(consumedToken.userId);
    if (!user || user.accountStatus === "SUSPENDED") {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message:
            "The account associated with this link is not available.",
        },
        { status: 400 }
      );
    }

    // Hash new password and save
    user.passwordHash = await hashPassword(password);
    await user.save();

    // Security requirement: Revoke all existing sessions for this user
    await revokeAllUserSessions(user._id.toString());
    await destroySession();

    // Invalidate any other outstanding password reset tokens for this user
    await OneTimeToken.updateMany(
      {
        userId: user._id,
        purpose: "PASSWORD_RESET",
        consumedAt: null,
      },
      {
        $set: { consumedAt: now },
      }
    );

    return NextResponse.json<ApiResponse>({
      success: true,
      message:
        "Your password has been successfully reset. Please log in with your new password.",
    });
  } catch (error) {
    console.error("❌ Reset password error:", (error as Error).message);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: "An error occurred while resetting your password.",
      },
      { status: 500 }
    );
  }
}
