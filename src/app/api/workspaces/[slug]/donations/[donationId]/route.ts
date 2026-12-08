import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireFinanceManager, getFinanceContext } from "@/lib/auth/finance-auth";
import { Donation, AuditLog, getNextReceiptNumber, type IDonation } from "@/models";
import { updateDonationStatusSchema } from "@/lib/validation/finance";
import { toSafeDonation } from "@/lib/finance/finance-sanitize";
import type { ApiResponse, AuditLogAction, SafeDonation } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; donationId: string }>;
}

/**
 * GET /api/workspaces/[slug]/donations/[donationId]
 * Retrieves single donation record with tenant isolation.
 */
export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug, donationId } = await params;
    const { user, committee, isManager } = await getFinanceContext(slug);

    if (!user) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    if (!committee) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Committee workspace not found" },
        { status: 404 }
      );
    }

    await connectToDatabase();

    const donation = await Donation.findOne({
      _id: donationId,
      committeeId: committee._id,
    })
      .populate("eventId", "title")
      .populate("recordedBy", "name")
      .populate("verifiedBy", "name")
      .lean();

    if (!donation) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Donation record not found in this committee workspace" },
        { status: 404 }
      );
    }

    // Check authorization: finance manager OR the registered donor
    const isDonorOwner = donation.donorUserId && donation.donorUserId.toString() === user.id;
    if (!isManager && !isDonorOwner) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Access denied to this donation record" },
        { status: 403 }
      );
    }

    const popDonation = donation as unknown as {
      eventId?: { title?: string } | null;
      recordedBy?: { name?: string } | null;
      verifiedBy?: { name?: string } | null;
    };

    const safeDonation = toSafeDonation(
      donation as unknown as IDonation,
      committee.name,
      committee.slug,
      popDonation.eventId?.title,
      popDonation.recordedBy?.name,
      popDonation.verifiedBy?.name,
      !isManager // mask internal notes for donors
    );

    return NextResponse.json<ApiResponse<SafeDonation>>({
      success: true,
      message: "Donation retrieved successfully",
      data: safeDonation,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("GET /api/workspaces/[slug]/donations/[donationId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve donation" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[slug]/donations/[donationId]
 * Updates donation status (verification, rejection, cancellation, refund).
 * Requires authorized FINANCE_MANAGER or COMMITTEE_ADMIN.
 * Allocates atomic receipt number on verification.
 */
export async function PATCH(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug, donationId } = await params;
    const { user, committee } = await requireFinanceManager(slug);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = updateDonationStatusSchema.safeParse(body);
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

    const { status, internalNotes } = parseResult.data;

    await connectToDatabase();

    const donation = await Donation.findOne({
      _id: donationId,
      committeeId: committee._id,
    });

    if (!donation) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Donation record not found in this committee workspace" },
        { status: 404 }
      );
    }

    const previousStatus = donation.status;
    let receiptAllocated: string | undefined;

    if (status === "VERIFIED") {
      donation.status = "VERIFIED";
      donation.verifiedBy = user.id as unknown as typeof donation.verifiedBy;
      donation.verifiedAt = new Date();

      // Allocate unique atomic receipt sequence if not already assigned
      if (!donation.receiptNumber) {
        donation.receiptNumber = await getNextReceiptNumber(committee._id, committee.slug);
        receiptAllocated = donation.receiptNumber;
      }
    } else {
      donation.status = status;
    }

    if (internalNotes) {
      donation.internalNotes = internalNotes;
    }

    await donation.save();

    // Determine audit action
    let auditAction: AuditLogAction = "DONATION_VERIFIED";
    if (status === "REJECTED") auditAction = "DONATION_REJECTED";
    else if (status === "CANCELLED") auditAction = "DONATION_CANCELLED";
    else if (status === "REFUNDED") auditAction = "DONATION_REFUNDED";

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: auditAction,
      metadata: {
        donationId: donation._id.toString(),
        previousStatus,
        newStatus: status,
        receiptNumber: donation.receiptNumber,
        amountPaise: donation.amountPaise,
      },
    }).catch((err) => console.error("Audit log error:", err));

    if (receiptAllocated) {
      await AuditLog.create({
        userId: user.id,
        committeeId: committee._id,
        action: "RECEIPT_ISSUED",
        metadata: {
          donationId: donation._id.toString(),
          receiptNumber: receiptAllocated,
          amountPaise: donation.amountPaise,
        },
      }).catch((err) => console.error("Audit log error:", err));
    }

    const safeDonation = toSafeDonation(
      donation,
      committee.name,
      committee.slug,
      undefined,
      undefined,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeDonation>>({
      success: true,
      message: `Donation status updated to ${status} successfully`,
      data: safeDonation,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("PATCH /api/workspaces/[slug]/donations/[donationId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to update donation status" },
      { status: 500 }
    );
  }
}
