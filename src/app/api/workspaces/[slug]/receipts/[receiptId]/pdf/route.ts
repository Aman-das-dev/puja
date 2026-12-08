import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { getFinanceContext } from "@/lib/auth/finance-auth";
import { Donation } from "@/models";
import { generateDonationReceiptPdf } from "@/lib/finance/receipt-pdf";
import type { ApiResponse } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string; receiptId: string }>;
}

/**
 * GET /api/workspaces/[slug]/receipts/[receiptId]/pdf
 * Streams printable PDF receipt with deep maroon and gold design.
 * Enforces ownership and committee authorization.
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
      .populate("verifiedBy", "name");

    if (!donation) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Receipt record not found in this committee workspace" },
        { status: 404 }
      );
    }

    const isOwner = donation.donorUserId && donation.donorUserId.toString() === user.id;
    if (!isManager && !isOwner) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Access denied to this receipt PDF" },
        { status: 403 }
      );
    }

    const pdfBuffer = await generateDonationReceiptPdf({
      donation,
      committee,
      eventTitle: (donation.eventId as unknown as { title?: string } | null)?.title,
      verifierName: (donation.verifiedBy as unknown as { name?: string } | null)?.name,
    });

    const filename = `PujaSphere-Receipt-${donation.receiptNumber || donation._id.toString()}.pdf`;

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Content-Length": pdfBuffer.length.toString(),
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
      },
    });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    console.error("GET /api/workspaces/[slug]/receipts/[receiptId]/pdf error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to generate receipt PDF" },
      { status: 500 }
    );
  }
}
