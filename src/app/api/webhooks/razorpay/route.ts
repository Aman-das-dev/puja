import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { PaymentTransaction, Donation, Committee, AuditLog, getNextReceiptNumber } from "@/models";
import { verifyWebhookSignature } from "@/lib/payment/razorpay-service";
import { sendNotification } from "@/lib/notifications/notification-service";

export const instant = false;

/**
 * POST /api/webhooks/razorpay
 * Authoritative asynchronous Razorpay webhook processor.
 * Verifies raw body signature, ensures idempotency, and reconciles payments and receipts.
 */
export async function POST(req: NextRequest) {
  try {
    const signature = req.headers.get("x-razorpay-signature");
    if (!signature) {
      return NextResponse.json(
        { success: false, message: "Missing x-razorpay-signature header" },
        { status: 400 }
      );
    }

    const rawBody = await req.text();
    if (!rawBody) {
      return NextResponse.json(
        { success: false, message: "Missing webhook request body" },
        { status: 400 }
      );
    }

    // 1. Verify webhook signature
    const isValidSignature = verifyWebhookSignature(rawBody, signature);
    if (!isValidSignature) {
      console.warn("Unauthorized webhook attempt: signature mismatch");
      return NextResponse.json(
        { success: false, message: "Invalid webhook signature" },
        { status: 400 }
      );
    }

    const payload = JSON.parse(rawBody);
    const eventType = payload.event as string;
    const eventId = (payload.event_id || payload.id || `evt_${Date.now()}`) as string;

    await connectToDatabase();

    // 2. Idempotency Check: Skip already-processed webhook events
    const alreadyProcessed = await PaymentTransaction.findOne({
      webhookEventIds: eventId,
    });

    if (alreadyProcessed) {
      return NextResponse.json({
        success: true,
        message: "Webhook event already processed (idempotent)",
        event: eventType,
      });
    }

    // 3. Process supported events
    if (eventType === "payment.captured") {
      const payment = payload.payload?.payment?.entity;
      if (!payment || !payment.order_id) {
        return NextResponse.json(
          { success: false, message: "Malformed payment.captured payload" },
          { status: 400 }
        );
      }

      const transaction = await PaymentTransaction.findOne({
        razorpayOrderId: payment.order_id,
      });

      if (!transaction) {
        return NextResponse.json(
          { success: false, message: "Transaction for order not found" },
          { status: 404 }
        );
      }

      // Out-of-order safeguard: Do not revert a refunded transaction to captured
      if (transaction.status === "REFUNDED") {
        transaction.webhookEventIds.push(eventId);
        await transaction.save();
        return NextResponse.json({
          success: true,
          message: "Transaction is already refunded; capture event recorded",
        });
      }

      const donation = await Donation.findById(transaction.donationId);
      const committee = await Committee.findById(transaction.committeeId);

      // If not already CAPTURED, update state and issue receipt
      if (transaction.status !== "CAPTURED") {
        transaction.status = "CAPTURED";
        transaction.razorpayPaymentId = payment.id;
        transaction.capturedAt = new Date();
        transaction.webhookEventIds.push(eventId);
        await transaction.save();

        if (donation && committee) {
          donation.status = "VERIFIED";
          donation.transactionReference = payment.id;
          donation.verifiedAt = new Date();

          if (!donation.receiptNumber) {
            donation.receiptNumber = await getNextReceiptNumber(committee._id, committee.slug);
          }
          await donation.save();

          // Audit log for authoritative webhook capture
          await AuditLog.create({
            userId: donation.recordedBy,
            committeeId: committee._id,
            action: "PAYMENT_CAPTURE_CONFIRMED",
            metadata: {
              source: "WEBHOOK",
              eventId,
              orderId: payment.order_id,
              paymentId: payment.id,
              donationId: donation._id.toString(),
              receiptNumber: donation.receiptNumber,
            },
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
            }).catch((err) => console.error("Webhook payment notification error:", err));
          }
        }
      } else {
        // Already captured (e.g. from checkout verify), simply register event ID
        transaction.webhookEventIds.push(eventId);
        await transaction.save();
      }

      return NextResponse.json({
        success: true,
        message: "Payment capture processed successfully",
        event: eventType,
      });
    }

    if (eventType === "payment.failed") {
      const payment = payload.payload?.payment?.entity;
      if (!payment || !payment.order_id) {
        return NextResponse.json(
          { success: false, message: "Malformed payment.failed payload" },
          { status: 400 }
        );
      }

      const transaction = await PaymentTransaction.findOne({
        razorpayOrderId: payment.order_id,
      });

      if (!transaction) {
        return NextResponse.json({ success: true, message: "Order not tracked" });
      }

      // Crucial safeguard: Never let a delayed failure event overwrite a confirmed successful payment
      if (transaction.status === "CAPTURED") {
        transaction.webhookEventIds.push(eventId);
        await transaction.save();
        return NextResponse.json({
          success: true,
          message: "Payment already captured; failure event recorded without mutating confirmed state",
        });
      }

      transaction.status = "FAILED";
      transaction.failureCode = payment.error_code || "PAYMENT_FAILED";
      transaction.failureMessage = payment.error_description || "Payment failed at gateway";
      transaction.webhookEventIds.push(eventId);
      await transaction.save();

      const donation = await Donation.findById(transaction.donationId);
      if (donation && donation.status === "PENDING_VERIFICATION") {
        donation.status = "REJECTED";
        donation.internalNotes = `Gateway payment failed: ${transaction.failureMessage}`;
        await donation.save();

        await AuditLog.create({
          userId: donation.recordedBy,
          committeeId: transaction.committeeId,
          action: "PAYMENT_FAILED",
          metadata: {
            source: "WEBHOOK",
            eventId,
            orderId: payment.order_id,
            donationId: donation._id.toString(),
            failureCode: transaction.failureCode,
            failureMessage: transaction.failureMessage,
          },
        });
      }

      return NextResponse.json({
        success: true,
        message: "Payment failure recorded",
        event: eventType,
      });
    }

    if (eventType === "refund.processed") {
      const refund = payload.payload?.refund?.entity;
      if (!refund || !refund.payment_id) {
        return NextResponse.json(
          { success: false, message: "Malformed refund.processed payload" },
          { status: 400 }
        );
      }

      const transaction = await PaymentTransaction.findOne({
        razorpayPaymentId: refund.payment_id,
      });

      if (transaction) {
        transaction.status = "REFUNDED";
        transaction.refundId = refund.id;
        transaction.refundAmountPaise = refund.amount;
        transaction.refundedAt = new Date();
        transaction.webhookEventIds.push(eventId);
        await transaction.save();

        const donation = await Donation.findById(transaction.donationId);
        if (donation) {
          donation.status = "REFUNDED";
          await donation.save();

          await AuditLog.create({
            userId: donation.recordedBy,
            committeeId: transaction.committeeId,
            action: "PAYMENT_REFUND_CONFIRMED",
            metadata: {
              source: "WEBHOOK",
              eventId,
              refundId: refund.id,
              paymentId: refund.payment_id,
              donationId: donation._id.toString(),
              refundAmountPaise: refund.amount,
            },
          });

          if (donation.donorUserId) {
            sendNotification({
              recipientUserId: donation.donorUserId.toString(),
              committeeId: transaction.committeeId.toString(),
              category: "PAYMENT",
              title: "Donation Refund Processed",
              message: `A refund of ₹${(refund.amount / 100).toFixed(2)} has been processed for your donation.`,
              destinationPath: `/workspaces`,
              deduplicationKey: `donation-refund-${refund.id}`,
              metadata: { refundId: refund.id, amountPaise: refund.amount },
            }).catch((err) => console.error("Webhook refund notification error:", err));
          }
        }
      }

      return NextResponse.json({
        success: true,
        message: "Refund processed successfully",
        event: eventType,
      });
    }

    // Unhandled event acknowledgment
    return NextResponse.json({
      success: true,
      message: `Event '${eventType}' acknowledged`,
      event: eventType,
    });
  } catch (error: unknown) {
    console.error("Webhook processing error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Internal error processing webhook",
      },
      { status: 500 }
    );
  }
}
