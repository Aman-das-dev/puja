import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { resolveCommittee } from "@/lib/auth/committee-auth";
import { getVolunteerContext } from "@/lib/auth/volunteer-auth";
import { requireVerifiedUser } from "@/lib/auth/authorization";
import {
  VolunteerApplication,
  CommitteeMembership,
  User,
  AuditLog,
} from "@/models";
import { reviewVolunteerApplicationSchema } from "@/lib/validation/volunteer";
import { toSafeVolunteerApplication } from "@/lib/volunteer/volunteer-sanitize";
import {
  sendVolunteerApplicationApprovedEmail,
  sendVolunteerApplicationRejectedEmail,
} from "@/lib/email/email-service";
import type { ApiResponse, SafeVolunteerApplication } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; applicationId: string }>;
}

/**
 * PATCH /api/workspaces/[slug]/volunteer-applications/[applicationId]
 * Reviews (Approve/Reject) or withdraws a volunteer application.
 */
export async function PATCH(
  request: NextRequest,
  { params }: RouteProps
) {
  try {
    const user = await requireVerifiedUser();
    const { slug, applicationId } = await params;

    const committee = await resolveCommittee(slug);
    if (!committee) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Committee workspace not found" },
        { status: 404 }
      );
    }

    await connectToDatabase();

    const application = await VolunteerApplication.findOne({
      _id: applicationId,
      committeeId: committee._id,
    });

    if (!application) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Volunteer application not found" },
        { status: 404 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    // Check if applicant is withdrawing their own pending application
    if (body.status === "WITHDRAWN") {
      if (application.userId.toString() !== user.id) {
        return NextResponse.json<ApiResponse>(
          { success: false, message: "You can only withdraw your own applications" },
          { status: 403 }
        );
      }

      if (application.status !== "PENDING") {
        return NextResponse.json<ApiResponse>(
          { success: false, message: `Cannot withdraw an application with status ${application.status}` },
          { status: 400 }
        );
      }

      application.status = "WITHDRAWN";
      await application.save();

      const safeApplication = toSafeVolunteerApplication(
        application,
        committee.name,
        committee.slug,
        user.name,
        user.email,
        user.phone
      );

      return NextResponse.json<ApiResponse<SafeVolunteerApplication>>({
        success: true,
        message: "Volunteer application withdrawn successfully",
        data: safeApplication,
      });
    }

    // Review requires coordinator or committee admin role
    const { isCoordinator } = await getVolunteerContext(slug);
    if (!isCoordinator) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message:
            "Access denied: Only volunteer coordinators or committee administrators can review applications",
        },
        { status: 403 }
      );
    }

    // Prevent self-approval
    if (application.userId.toString() === user.id) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Conflict of interest: Applicants cannot approve or review their own applications",
        },
        { status: 403 }
      );
    }

    if (application.status !== "PENDING") {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: `Application has already been reviewed (current status: ${application.status})`,
        },
        { status: 400 }
      );
    }

    const parseResult = reviewVolunteerApplicationSchema.safeParse(body);
    if (!parseResult.success) {
      const errors: Record<string, string[]> = {};
      for (const issue of parseResult.error.issues) {
        const path = issue.path.join(".") || "form";
        errors[path] = errors[path] || [];
        errors[path].push(issue.message);
      }
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Validation failed", errors },
        { status: 400 }
      );
    }

    const { status: targetStatus, rejectionReason } = parseResult.data;

    application.status = targetStatus;
    application.reviewedBy = user.id as unknown as typeof application.reviewedBy;
    application.reviewedAt = new Date();
    if (rejectionReason) {
      application.rejectionReason = rejectionReason;
    }

    await application.save();

    // Fetch applicant details for notifications
    const applicantUser = await User.findById(application.userId).lean();

    if (targetStatus === "APPROVED") {
      // Ensure committee membership with VOLUNTEER role
      const existingMembership = await CommitteeMembership.findOne({
        userId: application.userId,
        committeeId: committee._id,
      });

      if (!existingMembership) {
        await CommitteeMembership.create({
          userId: application.userId,
          committeeId: committee._id,
          role: "VOLUNTEER",
          status: "ACTIVE",
          joinedAt: new Date(),
        });
      } else if (existingMembership.status !== "ACTIVE") {
        existingMembership.status = "ACTIVE";
        await existingMembership.save();
      }

      await AuditLog.create({
        userId: user.id,
        committeeId: committee._id,
        action: "VOLUNTEER_APPLICATION_APPROVED",
        metadata: {
          applicationId: application._id.toString(),
          applicantUserId: application.userId.toString(),
        },
      }).catch((err) => console.error("Audit log error:", err));

      if (applicantUser) {
        sendVolunteerApplicationApprovedEmail(
          applicantUser.email,
          applicantUser.name,
          committee.name
        ).catch((err) => console.error("Email notification error:", err));
      }
    } else {
      // REJECTED
      await AuditLog.create({
        userId: user.id,
        committeeId: committee._id,
        action: "VOLUNTEER_APPLICATION_REJECTED",
        metadata: {
          applicationId: application._id.toString(),
          applicantUserId: application.userId.toString(),
          rejectionReason,
        },
      }).catch((err) => console.error("Audit log error:", err));

      if (applicantUser) {
        sendVolunteerApplicationRejectedEmail(
          applicantUser.email,
          applicantUser.name,
          committee.name,
          rejectionReason
        ).catch((err) => console.error("Email notification error:", err));
      }
    }

    const safeApplication = toSafeVolunteerApplication(
      application,
      committee.name,
      committee.slug,
      applicantUser?.name,
      applicantUser?.email,
      applicantUser?.phone,
      undefined,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeVolunteerApplication>>({
      success: true,
      message: `Volunteer application ${targetStatus.toLowerCase()} successfully`,
      data: safeApplication,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("PATCH /api/workspaces/[slug]/volunteer-applications/[applicationId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to update volunteer application" },
      { status: 500 }
    );
  }
}
