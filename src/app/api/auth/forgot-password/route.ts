import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { User, OneTimeToken } from "@/models";
import {
  forgotPasswordSchema,
  normalizeEmail,
} from "@/lib/validation/auth";
import { generateRandomToken, hashToken } from "@/lib/auth/tokens";
import { sendPasswordResetEmail } from "@/lib/email/email-service";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import { getServerEnv } from "@/lib/env";
import type { ApiResponse } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimit(`forgot-ip:${clientIp}`, 5, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many requests. Please wait a moment before trying again.",
        },
        {
          status: 429,
          headers: { "Retry-After": rateLimit.retryAfterSeconds.toString() },
        }
      );
    }

    const body = await req.json().catch(() => null);
    const validation = forgotPasswordSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const normalized = normalizeEmail(validation.data.email);
    const genericSuccess =
      "If an account exists with this email address, password reset instructions have been sent.";

    await connectToDatabase();
    const env = getServerEnv();

    const user = await User.findOne({ normalizedEmail: normalized });

    if (user && user.accountStatus !== "SUSPENDED") {
      // Invalidate existing unused password reset tokens for this user
      await OneTimeToken.updateMany(
        {
          userId: user._id,
          purpose: "PASSWORD_RESET",
          consumedAt: null,
        },
        {
          $set: { consumedAt: new Date() },
        }
      );

      // Generate new token
      const rawToken = generateRandomToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(
        Date.now() + env.PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000
      );

      await OneTimeToken.create({
        userId: user._id,
        tokenHash,
        purpose: "PASSWORD_RESET",
        expiresAt,
        consumedAt: null,
      });

      const emailResult = await sendPasswordResetEmail(user.email, user.name, rawToken);
      const isDev = env.NODE_ENV === "development";
      const devResetUrl = emailResult.mode === "simulated" && isDev ? emailResult.previewUrl : undefined;

      return NextResponse.json<ApiResponse>({
        success: true,
        message: genericSuccess,
        data: devResetUrl ? { devResetUrl } : undefined,
      });
    }

    return NextResponse.json<ApiResponse>({
      success: true,
      message: genericSuccess,
    });
  } catch (error) {
    console.error("❌ Forgot password error:", (error as Error).message);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: "An error occurred. Please try again later.",
      },
      { status: 500 }
    );
  }
}
