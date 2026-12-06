import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import {
  requireSuperAdmin,
  AuthError,
  toSafeUser,
  revokeAllUserSessions,
  assertNotSelfLockout,
} from "@/lib/auth";
import { User } from "@/models/User";
import { AuditLog } from "@/models/AuditLog";
import { updateUserStatusSchema } from "@/lib/validation/admin";
import type { ApiResponse, SafeUser } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const currentUser = await requireSuperAdmin();
    const { userId } = await params;

    if (!mongoose.Types.ObjectId.isValid(userId) || userId.length !== 24) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid user ID format" },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = updateUserStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid payload", errors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { accountStatus, reason } = parsed.data;

    // Prevent administrator from locking themselves out
    assertNotSelfLockout(currentUser.id, userId, accountStatus);

    await connectToDatabase();
    const targetUser = await User.findById(userId);

    if (!targetUser) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    const previousStatus = targetUser.accountStatus;
    targetUser.accountStatus = accountStatus;
    await targetUser.save();

    // If account was suspended, revoke all active sessions immediately
    if (accountStatus === "SUSPENDED") {
      await revokeAllUserSessions(targetUser._id.toString());
    }

    // Write audit log
    await AuditLog.create({
      userId: currentUser.id,
      action: "USER_STATUS_UPDATED",
      metadata: {
        targetUserId: targetUser._id.toString(),
        targetEmail: targetUser.email,
        previousStatus,
        newStatus: accountStatus,
        reason: reason || undefined,
      },
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
    });

    return NextResponse.json<ApiResponse<{ user: SafeUser }>>({
      success: true,
      message: `User status successfully updated to ${accountStatus}`,
      data: {
        user: toSafeUser(targetUser),
      },
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json<ApiResponse>({ success: false, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json<ApiResponse>({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
