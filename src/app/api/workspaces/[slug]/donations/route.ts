import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { requireFinanceManager, getFinanceContext } from "@/lib/auth/finance-auth";
import { Donation, Event, User, AuditLog, type IDonation } from "@/models";
import { recordDonationSchema } from "@/lib/validation/finance";
import { toSafeDonation } from "@/lib/finance/finance-sanitize";
import type { ApiResponse, SafeDonation } from "@/types";

export const instant = false;

interface RouteProps {
  params: Promise<{ slug: string }>;
}

/**
 * GET /api/workspaces/[slug]/donations
 * Retrieves donations for a committee workspace.
 * Authorized finance managers see all donations.
 * Registered regular users see only their own donations.
 */
export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug } = await params;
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

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const eventId = searchParams.get("eventId");
    const paymentMethod = searchParams.get("paymentMethod");
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const skip = (page - 1) * limit;

    await connectToDatabase();

    const query: Record<string, unknown> = {
      committeeId: committee._id,
    };

    if (isManager) {
      if (status) query.status = status;
    } else {
      // Non-managers only see their own eligible records
      query.donorUserId = user.id;
      if (status) query.status = status;
    }

    if (eventId) query.eventId = eventId;
    if (paymentMethod) query.paymentMethod = paymentMethod;

    const [donations, total] = await Promise.all([
      Donation.find(query)
        .sort({ donationDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("eventId", "title")
        .populate("recordedBy", "name")
        .populate("verifiedBy", "name")
        .lean(),
      Donation.countDocuments(query),
    ]);

    interface PopulatedDonation {
      eventId?: { title?: string } | null;
      recordedBy?: { name?: string } | null;
      verifiedBy?: { name?: string } | null;
    }

    const safeDonations: SafeDonation[] = donations.map((d) => {
      const pop = d as unknown as PopulatedDonation;
      return toSafeDonation(
        d as unknown as IDonation,
        committee.name,
        committee.slug,
        pop.eventId?.title,
        pop.recordedBy?.name,
        pop.verifiedBy?.name,
        !isManager // mask internal notes for donors/public
      );
    });

    return NextResponse.json<
      ApiResponse<{
        donations: SafeDonation[];
        pagination: { total: number; page: number; limit: number; totalPages: number };
      }>
    >({
      success: true,
      message: "Donations retrieved successfully",
      data: {
        donations: safeDonations,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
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
    console.error("GET /api/workspaces/[slug]/donations error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to retrieve donations" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/workspaces/[slug]/donations
 * Records a new donation for the committee workspace.
 * Allowed only for authorized FINANCE_MANAGER or COMMITTEE_ADMIN.
 */
export async function POST(request: NextRequest, { params }: RouteProps) {
  try {
    const { slug } = await params;
    const { user, committee } = await requireFinanceManager(slug);

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = recordDonationSchema.safeParse(body);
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

    const {
      eventId,
      donorUserId,
      donorName,
      donorEmail,
      donorPhone,
      isAnonymous,
      amount,
      currency,
      paymentMethod,
      purpose,
      donationDate,
      transactionReference,
      internalNotes,
    } = parseResult.data;

    await connectToDatabase();

    // Prevent duplicate records if a reliable external transaction reference exists
    if (transactionReference && transactionReference.trim() !== "") {
      const existingRef = await Donation.findOne({
        committeeId: committee._id,
        transactionReference: transactionReference.trim(),
      });
      if (existingRef) {
        return NextResponse.json<ApiResponse>(
          {
            success: false,
            message: "A donation with this transaction reference already exists in this committee",
          },
          { status: 409 }
        );
      }
    }

    // Verify event belongs to committee if provided
    let eventTitle: string | undefined;
    if (eventId) {
      const eventDoc = await Event.findOne({
        _id: eventId,
        committeeId: committee._id,
      });
      if (!eventDoc) {
        return NextResponse.json<ApiResponse>(
          { success: false, message: "Event not found in this committee workspace" },
          { status: 400 }
        );
      }
      eventTitle = eventDoc.title;
    }

    // Verify donor user exists if provided
    if (donorUserId) {
      const donorUser = await User.findById(donorUserId);
      if (!donorUser) {
        return NextResponse.json<ApiResponse>(
          { success: false, message: "Registered donor user not found" },
          { status: 400 }
        );
      }
    }

    const donation = await Donation.create({
      committeeId: committee._id,
      eventId: eventId || undefined,
      donorUserId: donorUserId || undefined,
      donorName: isAnonymous ? "Anonymous Donor" : (donorName || "Anonymous Donor"),
      donorEmail: donorEmail || undefined,
      donorPhone: donorPhone || undefined,
      isAnonymous: !!isAnonymous,
      amountPaise: amount,
      currency: currency || "INR",
      paymentMethod,
      purpose: purpose || "Puja General Fund",
      donationDate: donationDate ? new Date(donationDate) : new Date(),
      recordedBy: user.id,
      status: "PENDING_VERIFICATION",
      transactionReference: transactionReference ? transactionReference.trim() : undefined,
      internalNotes: internalNotes || undefined,
    });

    await AuditLog.create({
      userId: user.id,
      committeeId: committee._id,
      action: "DONATION_RECORDED",
      metadata: {
        donationId: donation._id.toString(),
        amountPaise: amount,
        currency,
        paymentMethod,
        isAnonymous,
        donorName: isAnonymous ? "Anonymous" : donorName,
        transactionReference,
      },
    }).catch((err) => console.error("Audit log error:", err));

    const safeDonation = toSafeDonation(
      donation,
      committee.name,
      committee.slug,
      eventTitle,
      user.name
    );

    return NextResponse.json<ApiResponse<SafeDonation>>(
      {
        success: true,
        message: "Donation recorded successfully and pending verification",
        data: safeDonation,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const err = error as { status?: number; code?: number; message?: string };
    if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: err.message || "Request failed" },
        { status: err.status }
      );
    }
    if (err?.code === 11000) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Duplicate transaction reference detected for this committee" },
        { status: 409 }
      );
    }
    console.error("POST /api/workspaces/[slug]/donations error:", error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: "Failed to record donation" },
      { status: 500 }
    );
  }
}
