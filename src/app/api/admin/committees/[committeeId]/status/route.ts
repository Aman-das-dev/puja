import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireSuperAdmin, AuthError, resolveAnyCommittee } from "@/lib/auth";
import { AuditLog } from "@/models/AuditLog";
import { toSafeCommittee } from "@/lib/workspace/workspace-sanitize";
import { updateCommitteeStatusSchema } from "@/lib/validation/admin";
import type { ApiResponse, SafeCommittee } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ committeeId: string }> }
) {
  try {
    const currentUser = await requireSuperAdmin();
    const { committeeId } = await params;

    const body = await request.json().catch(() => ({}));
    const parsed = updateCommitteeStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid payload", errors: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { status, reason } = parsed.data;

    await connectToDatabase();
    const committee = await resolveAnyCommittee(committeeId);

    if (!committee) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Committee not found" },
        { status: 404 }
      );
    }

    const previousStatus = committee.status;
    committee.status = status;
    await committee.save();

    // Write audit log
    await AuditLog.create({
      userId: currentUser.id,
      committeeId: committee._id,
      action: "COMMITTEE_STATUS_UPDATED",
      metadata: {
        committeeSlug: committee.slug,
        committeeName: committee.name,
        previousStatus,
        newStatus: status,
        reason: reason || undefined,
      },
      ipAddress: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim(),
    });

    return NextResponse.json<ApiResponse<{ committee: SafeCommittee }>>({
      success: true,
      message: `Committee status successfully updated to ${status}`,
      data: {
        committee: toSafeCommittee(committee),
      },
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json<ApiResponse>({ success: false, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json<ApiResponse>({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
