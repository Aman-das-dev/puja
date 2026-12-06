import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { User, OneTimeToken } from "@/models";
import { verifyEmailSchema } from "@/lib/validation/auth";
import { hashToken } from "@/lib/auth/tokens";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimit(`verify-ip:${clientIp}`, 10, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many verification requests. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": rateLimit.retryAfterSeconds.toString() },
        }
      );
    }

    const body = await req.json().catch(() => null);
    const validation = verifyEmailSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid or malformed verification token." },
        { status: 400 }
      );
    }

    const { token } = validation.data;
    const tokenHash = hashToken(token);

    await connectToDatabase();
    const now = new Date();

    // Atomically find and consume token to prevent token replay / race conditions
    const consumedToken = await OneTimeToken.findOneAndUpdate(
      {
        tokenHash,
        purpose: "EMAIL_VERIFICATION",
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
            "This verification link is invalid, has expired, or has already been used.",
        },
        { status: 400 }
      );
    }

    // Update user status
    const user = await User.findById(consumedToken.userId);
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "User account could not be found." },
        { status: 400 }
      );
    }

    user.emailVerifiedAt = now;
    if (user.accountStatus === "PENDING_EMAIL_VERIFICATION") {
      user.accountStatus = "ACTIVE";
    }
    await user.save();

    return NextResponse.json<ApiResponse>({
      success: true,
      message: "Email address verified successfully. You may now log in to your account.",
    });
  } catch (error) {
    console.error("❌ Email verification error:", (error as Error).message);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: "An error occurred during verification. Please try again.",
      },
      { status: 500 }
    );
  }
}
