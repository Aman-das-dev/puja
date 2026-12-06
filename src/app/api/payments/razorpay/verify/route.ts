import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { Donation, PaymentTransaction, Committee, AuditLog, getNextReceiptNumber } from "@/models";
import { checkRateLimit } from "@/lib/rate-limit/rate-limiter";
import { verifyRazorpayPaymentSchema } from "@/lib/validation/payment";
import { verifyPaymentSignature } from "@/lib/payment/razorpay-service";
import { sendNotification } from "@/lib/notifications/notification-service";
import type { ApiResponse, RazorpayVerifyResult } from "@/types";

export const instant = false;

/**
 * POST /api/payments/razorpay/verify
 * Verifies Razorpay Checkout signature, marks transaction captured, verifies donation,
 * and atomically issues an official digital receipt.
 */
export async function POST(req: NextRequest) {
  try {
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimit(`rzp-verify:${clientIp}`, 20, 60);
    if (!rateLimit.allowed) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Too many verification requests. Please try again shortly.",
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

    const parseResult = verifyRazorpayPaymentSchema.safeParse(body);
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
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      donationId,
    } = parseResult.data;

    await connectToDatabase();

    // 1. Locate PaymentTransaction by Order ID
    const transaction = await PaymentTransaction.findOne({
      razorpayOrderId: razorpay_order_id,
    });

    if (!transaction) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Payment order reference not found. Unable to verify transaction.",
        },
        { status: 404 }
      );
    }

    // 2. Validate donation reference match
    if (donationId && transaction.donationId.toString() !== donationId) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Mismatched donation reference for this payment order.",
        },
        { status: 400 }
      );
    }

    const donation = await Donation.findById(transaction.donationId);
    if (!donation) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Associated donation record not found.",
        },
        { status: 404 }
      );
    }

    const committee = await Committee.findById(transaction.committeeId);
    if (!committee) {
      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Associated committee workspace not found.",
        },
        { status: 404 }
      );
    }

    // 3. Cryptographically verify signature using server-held secret
    const isValidSignature = verifyPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });

    if (!isValidSignature) {
      transaction.status = "FAILED";
      transaction.failureMessage = "Cryptographic signature mismatch during checkout verification";
      await transaction.save();

      await AuditLog.create({
        userId: donation.recordedBy,
        committeeId: committee._id,
        action: "PAYMENT_VERIFICATION_FAILED",
        metadata: {
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          donationId: donation._id.toString(),
          reason: "Invalid HMAC SHA256 checkout signature",
        },
        ipAddress: clientIp,
      });

      return NextResponse.json<ApiResponse>(
        {
          success: false,
          message: "Payment verification failed: Invalid checkout signature.",
        },
        { status: 400 }
      );
    }

    // 4. Idempotency Check: Already captured & receipt issued
    if (transaction.status === "CAPTURED" && donation.status === "VERIFIED") {
      return NextResponse.json<ApiResponse<RazorpayVerifyResult>>({
        success: true,
        message: "Payment already verified and confirmed",
        data: {
          donationId: donation._id.toString(),
          orderId: razorpay_order_id,
          paymentId: razorpay_payment_id,
          status: "CAPTURED",
          receiptNumber: donation.receiptNumber,
          receiptUrl: `/workspaces/${committee.slug}/finance/receipts/${donation._id.toString()}`,
        },
      });
    }

    // 5. Update PaymentTransaction
    transaction.razorpayPaymentId = razorpay_payment_id;
    transaction.razorpaySignature = razorpay_signature;
    transaction.status = "CAPTURED";
    transaction.capturedAt = new Date();
    await transaction.save();

    // 6. Update Donation and allocate unique atomic receipt
    donation.status = "VERIFIED";
    donation.transactionReference = razorpay_payment_id;
    donation.verifiedAt = new Date();

    if (!donation.receiptNumber) {
      donation.receiptNumber = await getNextReceiptNumber(committee._id, committee.slug);
    }
    await donation.save();

    // 7. Audit Logging
    await AuditLog.create({
      userId: donation.recordedBy,
      committeeId: committee._id,
      action: "PAYMENT_VERIFICATION_SUCCEEDED",
      metadata: {
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        donationId: donation._id.toString(),
        amountPaise: donation.amountPaise,
        receiptNumber: donation.receiptNumber,
      },
      ipAddress: clientIp,
    });

    await AuditLog.create({
      userId: donation.recordedBy,
      committeeId: committee._id,
      action: "PAYMENT_CAPTURE_CONFIRMED",
      metadata: {
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
        amountPaise: donation.amountPaise,
        donationId: donation._id.toString(),
      },
      ipAddress: clientIp,
    });

    await AuditLog.create({
      userId: donation.recordedBy,
      committeeId: committee._id,
      action: "RECEIPT_ISSUED",
      metadata: {
        donationId: donation._id.toString(),
        receiptNumber: donation.receiptNumber,
        amountPaise: donation.amountPaise,
      },
      ipAddress: clientIp,
    });

    if (donation.donorUserId) {
      sendNotification({
        recipientUserId: donation.donorUserId.toString(),
        committeeId: committee._id.toString(),
        category: "PAYMENT",
        title: "Donation Receipt Confirmed",
        message: `Your donation of ₹${(donation.amountPaise / 100).toFixed(2)} to ${committee.name} has been confirmed. Receipt: ${donation.receiptNumber}.`,
        destinationPath: `/workspaces/${committee.slug}/finance/receipts/${donation._id.toString()}`,
        deduplicationKey: `donation-confirmed-${donation._id.toString()}`,
        metadata: {
          donationId: donation._id.toString(),
          receiptNumber: donation.receiptNumber,
          amountPaise: donation.amountPaise,
        },
      }).catch((err) => console.error("Payment notification error:", err));
    }

    return NextResponse.json<ApiResponse<RazorpayVerifyResult>>({
      success: true,
      message: "Online donation verified and digital receipt issued successfully",
      data: {
        donationId: donation._id.toString(),
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        status: "CAPTURED",
        receiptNumber: donation.receiptNumber,
        receiptUrl: `/workspaces/${committee.slug}/finance/receipts/${donation._id.toString()}`,
      },
    });
  } catch (error: unknown) {
    console.error("Error during payment verification:", error);
    return NextResponse.json<ApiResponse>(
      {
        success: false,
        message: error instanceof Error ? error.message : "Internal error during payment verification",
      },
      { status: 500 }
    );
  }
}
