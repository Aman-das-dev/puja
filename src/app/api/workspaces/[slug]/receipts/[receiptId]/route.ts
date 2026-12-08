import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { getFinanceContext } from "@/lib/auth/finance-auth";
import { Donation, type IDonation } from "@/models";
import { toSafeReceipt } from "@/lib/finance/finance-sanitize";
import type { ApiResponse, SafeReceipt } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; receiptId: string }>;
}

/**
 * GET /api/workspaces/[slug]/receipts/[receiptId]
 * Retrieves digital receipt details by donation ID or receipt number.
 * Authorized finance managers can access for their committee.
 * Registered donors can access receipts for their own donations.
 */
export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug, receiptId } = await params;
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

    const isObjectId = mongoose.Types.ObjectId.isValid(receiptId) && receiptId.length === 24;
    const query: Record<string, unknown> = {
      committeeId: committee._id,
      ...(isObjectId ? { _id: receiptId } : { receiptNumber: receiptId }),
    };

    const donation = await Donation.findOne(query)
      .populate("eventId", "title")
      .populate("verifiedBy", "name")
      .lean();

    if (!donation) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Receipt record not found in this committee workspace" },
        { status: 404 }
      );
    }

    // Verify ownership: must be authorized finance manager or registered donor
    const isOwner = donation.donorUserId && donation.donorUserId.toString() === user.id;
    if (!isManager && !isOwner) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Access denied to this receipt" },
        { status: 403 }
      );
    }

    const safeReceipt = toSafeReceipt(
      donation as unknown as IDonation,
      committee,
      (donation as unknown as { eventId?: { title?: string } | null }).eventId?.title
    );

    return NextResponse.json<ApiResponse<SafeReceipt>>({
      success: true,
      message: "Receipt retrieved successfully",
      data: safeReceipt,
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("GET /api/workspaces/[slug]/receipts/[receiptId] error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve receipt" },
      { status: 500 }
    );
  }
}
