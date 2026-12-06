import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models";
import { loginSchema, normalizeEmail } from "@/lib/validation/auth";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, toSafeUser } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse, SafeUser } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    // 1. IP rate limit (10 attempts per minute)
    const ipRateLimit = await checkRateLimit(`login-ip:${clientIp}`, 10, 60);
    if (!ipRateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many login attempts. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": ipRateLimit.retryAfterSeconds.toString() },
        }
      );
    }

    // 2. Validate input
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const validation = loginSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Please provide a valid email and password" },
        { status: 400 }
      );
    }

    const { email, password } = validation.data;
    const normalized = normalizeEmail(email);

    // 3. Email-specific rate limit (5 attempts per minute to prevent targeted credential stuffing)
    const emailRateLimit = await checkRateLimit(`login-email:${normalized}`, 5, 60);
    if (!emailRateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many login attempts for this account. Please wait a moment.",
        },
        {
          status: 429,
          headers: { "Retry-After": emailRateLimit.retryAfterSeconds.toString() },
        }
      );
    }

    await connectToDatabase();

    // 4. Authenticate user
    const user = await User.findOne({ normalizedEmail: normalized });
    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid email or password" },
        { status: 401 }
      );
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid email or password" },
        { status: 401 }
      );
    }

    // 5. Account status checks
    if (user.accountStatus === "SUSPENDED") {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message:
            "Your account has been suspended. Please contact support.",
        },
        { status: 403 }
      );
    }

    if (
      user.accountStatus === "PENDING_EMAIL_VERIFICATION" ||
      !user.emailVerifiedAt
    ) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message:
            "Please verify your email address before logging in. A verification link was sent to your email.",
        },
        { status: 403 }
      );
    }

    // 6. Create session and update lastLoginAt
    await createSession(user._id.toString());

    user.lastLoginAt = new Date();
    await user.save().catch(() => {});

    return NextResponse.json<ApiResponse<{ user: SafeUser }>>({
      success: true,
      message: "Login successful",
      data: { user: toSafeUser(user) },
    });
  } catch (error) {
    console.error("❌ Login error:", (error as Error).message);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "An error occurred during login. Please try again." },
      { status: 500 }
    );
  }
}
