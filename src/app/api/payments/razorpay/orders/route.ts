import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Committee, Event, Donation, PaymentTransaction, AuditLog } from "@/models";
import { getCurrentUser } from "@/lib/auth/authorization";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import { getServerEnv } from "@/lib/env";
import { createRazorpayOrderSchema } from "@/lib/validation/payment";
import { parseToPaise } from "@/lib/validation/finance";
import { createRazorpayOrder } from "@/lib/payment/razorpay-service";
import type { ApiResponse, RazorpayOrderInitData } from "@/types";

export const instant = false;

/**
 * POST /api/payments/razorpay/orders
 * Creates a server-controlled pending donation and authoritative Razorpay order.
 */
export async function POST(req: NextRequest) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimit(`rzp-order:${clientIp}`, 15, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many donation attempts. Please try again shortly.",
        },
        {
          status: 429,
          headers: { "Retry-After": rateLimit.retryAfterSeconds.toString() },
        }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json<ApiResponse>(
        { success: false, message: "Invalid request payload" },
        { status: 400 }
      );
    }

    const parseResult = createRazorpayOrderSchema.safeParse(body);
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
      committeeSlug,
      amount,
      currency,
      purpose,
      eventId,
      donorName,
      donorEmail,
      donorPhone,
      isAnonymous,
      idempotencyKey,
    } = parseResult.data;

    const paiseRes = parseToPaise(amount);
    if (!paiseRes.success || !paiseRes.paise || paiseRes.paise < 100 || paiseRes.paise > 100000000) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Invalid donation amount. Allowed range is ₹1.00 to ₹10,00,000.00.",
        },
        { status: 400 }
      );
    }
    const amountPaise = paiseRes.paise;

    await connectToDatabase();

    // 1. Resolve target committee
    const committee = await Committee.findOne({
      slug: committeeSlug.toLowerCase().trim(),
      status: "ACTIVE",
    });

    if (!committee) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Committee not found or not currently active to receive donations",
        },
        { status: 404 }
      );
    }

    // 2. Validate optional festival event
    let eventTitle: string | undefined;
    if (eventId) {
      const eventDoc = await Event.findOne({
        _id: eventId,
        committeeId: committee._id,
        status: { $in: ["PUBLISHED", "DRAFT"] },
      });

      if (!eventDoc) {
        return NextResponse.json<ApiResponse>(
          {
            success: false,
            message: "Referenced festival event does not exist in this committee workspace",
          },
          { status: 400 }
        );
      }
      eventTitle = eventDoc.title;
    }

    // 3. Resolve actor (authenticated user or committee system record)
    const currentUser = await getCurrentUser().catch(() => null);

    // 4. Handle idempotency if key provided
    if (idempotencyKey) {
      const existingTx = await PaymentTransaction.findOne({
        committeeId: committee._id,
        idempotencyKey,
      });

      if (existingTx && (existingTx.status === "CREATED" || existingTx.status === "PENDING")) {
        const existingDonation = await Donation.findById(existingTx.donationId);
        const env = getServerEnv();

        return NextResponse.json<ApiResponse<RazorpayOrderInitData>>({
          success: true,
          message: "Retrieved existing pending order",
          data: {
            orderId: existingTx.razorpayOrderId,
            donationId: existingTx.donationId.toString(),
            amountPaise: existingTx.amountPaise,
            currency: existingTx.currency,
            keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID || "",
            committeeName: committee.name,
            committeeSlug: committee.slug,
            purpose: existingDonation?.purpose || purpose,
            donorName: existingDonation?.donorName || donorName,
            donorEmail: existingDonation?.donorEmail,
            donorPhone: existingDonation?.donorPhone,
          },
        });
      }
    }

    // 5. Verify Razorpay credentials
    const env = getServerEnv();
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Online payment gateway is currently unconfigured. Please contact committee administration.",
        },
        { status: 503 }
      );
    }

    // 6. Create initial Pending Donation record
    const recordedByUserId = currentUser?.id || committee.createdBy;

    const donation = await Donation.create({
      committeeId: committee._id,
      eventId: eventId ? eventId : undefined,
      donorUserId: currentUser?.id ? currentUser.id : undefined,
      donorName: isAnonymous ? "Devotee (Anonymous)" : donorName,
      donorEmail: donorEmail || undefined,
      donorPhone: donorPhone || undefined,
      isAnonymous: Boolean(isAnonymous),
      amountPaise,
      currency: currency || "INR",
      paymentMethod: "RAZORPAY_ONLINE",
      purpose: purpose || (eventTitle ? `${eventTitle} Donation` : "Puja & Festival Online Donation"),
      recordedBy: recordedByUserId,
      status: "PENDING_VERIFICATION",
    });

    // 7. Create authoritative Razorpay order
    let razorpayOrder;
    try {
      razorpayOrder = await createRazorpayOrder({
        amountPaise,
        currency: currency || "INR",
        receipt: `don_${donation._id.toString().slice(-14)}`,
        notes: {
          committeeId: committee._id.toString(),
          committeeSlug: committee.slug,
          donationId: donation._id.toString(),
        },
      });
    } catch (err: unknown) {
      console.error("Razorpay order creation failed:", err);
      // Mark donation rejected or cancelled on gateway failure
      donation.status = "CANCELLED";
      donation.internalNotes = `Payment gateway order failure: ${err instanceof Error ? err.message : "Provider unavailable"}`;
      await donation.save();

      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Payment provider was unable to create an order. Please try again shortly.",
        },
        { status: 502 }
      );
    }

    // 8. Create PaymentTransaction record
    const transaction = await PaymentTransaction.create({
      committeeId: committee._id,
      donationId: donation._id,
      provider: "RAZORPAY",
      razorpayOrderId: razorpayOrder.id,
      amountPaise,
      currency: razorpayOrder.currency,
      status: "CREATED",
      idempotencyKey: idempotencyKey || undefined,
    });

    // Update donation with transaction reference
    donation.transactionReference = razorpayOrder.id;
    await donation.save();

    // 9. Record Audit Log
    await AuditLog.create({
      userId: recordedByUserId,
      committeeId: committee._id,
      action: "PAYMENT_ORDER_CREATED",
      metadata: {
        orderId: razorpayOrder.id,
        donationId: donation._id.toString(),
        transactionId: transaction._id.toString(),
        amountPaise,
        currency: razorpayOrder.currency,
        isAnonymous: Boolean(isAnonymous),
      },
      ipAddress: clientIp,
    });

    return NextResponse.json<ApiResponse<RazorpayOrderInitData>>(
      {
        success: true,
        message: "Payment order initialized successfully",
        data: {
          orderId: razorpayOrder.id,
          donationId: donation._id.toString(),
          amountPaise,
          currency: razorpayOrder.currency,
          keyId: env.NEXT_PUBLIC_RAZORPAY_KEY_ID || env.RAZORPAY_KEY_ID || "",
          committeeName: committee.name,
          committeeSlug: committee.slug,
          purpose: donation.purpose,
          donorName: donation.donorName,
          donorEmail: donation.donorEmail,
          donorPhone: donation.donorPhone,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("Error creating payment order:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to initialize payment order",
      },
      { status: 500 }
    );
  }
}
