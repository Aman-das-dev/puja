import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { User, OneTimeToken } from "@/models";
import { registerSchema, normalizeEmail } from "@/lib/validation/auth";
import { hashPassword } from "@/lib/auth/password";
import { generateRandomToken, hashToken } from "@/lib/auth/tokens";
import { sendVerificationEmail } from "@/lib/email/email-service";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import { getServerEnv } from "@/lib/env";
import type { ApiResponse } from "@/types";

export async function POST(req: NextRequest) {
  try {
    // 1. Rate limiting by IP
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimit(`register:${clientIp}`, 5, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many registration attempts. Please try again later.",
        },
        {
          status: 429,
          headers: { "Retry-After": rateLimit.retryAfterSeconds.toString() },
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

    const validation = registerSchema.safeParse(body);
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
          message: "Validation failed",
          errors: fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, email, phone, password, registrationCategory } =
      validation.data;
    const normalized = normalizeEmail(email);

    await connectToDatabase();
    const env = getServerEnv();

    // 3. Check existing user (anti-enumeration: return identical success message if exists)
    const existing = await User.findOne({ normalizedEmail: normalized });
    if (existing) {
      return NextResponse.json<ApiResponse>(
        {
          success: true,
          message:
            "Registration received. If your email is new, a verification link has been sent to your inbox.",
        },
        { status: 200 }
      );
    }

    // 4. Hash password and persist user
    const passwordHash = await hashPassword(password);

    const user = await User.create({
      name,
      email: email.trim(),
      normalizedEmail: normalized,
      passwordHash,
      phone: phone ? phone.trim() : undefined,
      globalRole: "USER", // STRICTLY forced: public registration can never create administrative accounts
      registrationCategory,
      accountStatus: "PENDING_EMAIL_VERIFICATION",
      emailVerifiedAt: null,
    });

    // 5. Generate and persist single-use verification token
    const rawToken = generateRandomToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(
      Date.now() + env.VERIFICATION_TOKEN_TTL_MINUTES * 60 * 1000
    );

    await OneTimeToken.create({
      userId: user._id,
      tokenHash,
      purpose: "EMAIL_VERIFICATION",
      expiresAt,
      consumedAt: null,
    });

    // 6. Dispatch verification email
    const emailResult = await sendVerificationEmail(user.email, user.name, rawToken);

    const isDev = env.NODE_ENV === "development";
    let message = "Registration received. If your email is new, a verification link has been sent to your inbox.";
    let devVerificationUrl: string | undefined = undefined;

    if (emailResult.mode === "simulated" && isDev) {
      message = "Registration received. (Development Mode: SMTP email delivery is simulated).";
      devVerificationUrl = emailResult.previewUrl;
    } else if (emailResult.mode === "unconfigured") {
      message = "Registration received, but outbound email delivery is not configured. Please contact the administrator.";
    } else if (emailResult.mode === "failed") {
      message = "Registration received, but outbound email delivery failed. Please use 'Resend Verification' shortly.";
    }

    return NextResponse.json<ApiResponse>(
      {
        success: true,
        message,
        data: devVerificationUrl ? { devVerificationUrl } : undefined,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("❌ Registration error:", (error as Error).message);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: "An error occurred during registration. Please try again.",
      },
      { status: 500 }
    );
  }
}
