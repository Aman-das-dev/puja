import crypto from "crypto";
import Razorpay from "razorpay";
import { getServerEnv } from "@/lib/env";

/**
 * Retrieves the initialized Razorpay SDK instance.
 * Throws a sanitized descriptive error if required server environment variables are absent.
 */
export function getRazorpayClient(): Razorpay {
  const env = getServerEnv();

  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay payment gateway credentials are not configured on this server");
  }

  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  });
}

/**
 * Verifies Razorpay Checkout signature using HMAC SHA256 with timing-safe comparison.
 * The payload is strictly `${order_id}|${payment_id}`.
 */
export function verifyPaymentSignature(params: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): boolean {
  try {
    const env = getServerEnv();
    if (!env.RAZORPAY_KEY_SECRET) return false;

    const payload = `${params.razorpay_order_id}|${params.razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac("sha256", env.RAZORPAY_KEY_SECRET)
      .update(payload)
      .digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature, "utf8");
    const providedBuffer = Buffer.from(params.razorpay_signature, "utf8");

    if (expectedBuffer.length !== providedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
  } catch (error) {
    console.error("Signature verification error:", error);
    return false;
  }
}

/**
 * Verifies incoming Razorpay Webhook signature with timing-safe comparison.
 * Requires the raw unparsed request body string and the x-razorpay-signature header.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string
): boolean {
  try {
    const env = getServerEnv();
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      console.warn("RAZORPAY_WEBHOOK_SECRET is not configured on this server");
      return false;
    }

    const expectedSignature = crypto
      .createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest("hex");

    const expectedBuffer = Buffer.from(expectedSignature, "utf8");
    const providedBuffer = Buffer.from(signature, "utf8");

    if (expectedBuffer.length !== providedBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
  } catch (error) {
    console.error("Webhook signature verification error:", error);
    return false;
  }
}

/**
 * Creates an authoritative order with Razorpay.
 */
export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; status: string }> {
  const client = getRazorpayClient();
  const order = await client.orders.create({
    amount: params.amountPaise,
    currency: params.currency || "INR",
    receipt: params.receipt,
    notes: params.notes,
  });

  return {
    id: order.id,
    amount: Number(order.amount),
    currency: order.currency,
    status: order.status,
  };
}

/**
 * Initiates an authoritative refund with Razorpay.
 */
export async function createRazorpayRefund(params: {
  paymentId: string;
  amountPaise?: number;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; status: string }> {
  const client = getRazorpayClient();
  const options: Record<string, unknown> = {};
  if (params.amountPaise) {
    options.amount = params.amountPaise;
  }
  if (params.notes) {
    options.notes = params.notes;
  }

  const refund = await client.payments.refund(
    params.paymentId,
    options as Parameters<typeof client.payments.refund>[1]
  );

  return {
    id: refund.id,
    amount: Number(refund.amount),
    status: refund.status,
  };
}
