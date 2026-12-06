import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Membership } from "@/models/Membership";
import { Committee } from "@/models/Committee";
import { User } from "@/models/User";
import { hashQrToken } from "@/lib/membership/qr-token";
import { toPublicVerification } from "@/lib/membership/membership-sanitize";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import type { ApiResponse, PublicMembershipVerification } from "@/types";

interface RouteContext {
  params: Promise<{ token: string }>;
}

/**
 * GET: Minimal public membership verification.
 * Privacy-preserving: Returns only valid status, member name, membership number,
 * committee name, festival types, and dates.
 * Never leaks email, phone, address, notes, user IDs, or roles.
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    // Rate limit public verification: 30 attempts per minute
    const rateLimit = await checkRateLimit(`verify-qr:${clientIp}`, 30, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many verification requests. Please wait a moment.",
        },
        { status: 429 }
      );
    }

    const { token } = await context.params;
    if (!token || token.trim().length < 8) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid verification token" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    let membership = null;

    // Check if token is raw 64-char hex QR token
    if (token.trim().length === 64) {
      const tokenHash = hashQrToken(token);
      membership = await Membership.findOne({ qrTokenHash: tokenHash });
    } else if (
      mongoose.Types.ObjectId.isValid(token) &&
      token.trim().length === 24
    ) {
      // Direct ID fallback lookup from digital card link
      membership = await Membership.findById(token);
    }

    if (!membership) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Membership record could not be verified or has been revoked.",
        },
        { status: 404 }
      );
    }

    const committee = await Committee.findById(membership.committeeId);
    const memberUser = await User.findById(membership.userId);

    if (!committee || !memberUser) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Associated committee or member profile is unavailable.",
        },
        { status: 404 }
      );
    }

    const verification = toPublicVerification(
      membership,
      committee,
      memberUser.name
    );

    return NextResponse.json<
      ApiResponse<{ verification: PublicMembershipVerification }>
    >({
      success: true,
      message: verification.valid
        ? "Official membership verified successfully"
        : "Membership is currently invalid or suspended",
      data: { verification },
    });
  } catch (error) {
    return NextResponse.json<ApiResponse>(
      { success: false, message: (error as Error).message },
      { status: 500 }
    );
  }
}
