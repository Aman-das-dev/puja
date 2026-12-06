import { z } from "zod";
import { parseToPaise } from "./finance";

/**
 * Validation schema for initiating a Razorpay donation order.
 */
export const createRazorpayOrderSchema = z
  .object({
    committeeSlug: z
      .string()
      .min(1, "Committee identifier is required")
      .trim()
      .toLowerCase(),
    amount: z
      .union([z.number(), z.string()])
      .refine(
        (val) => {
          const res = parseToPaise(val);
          return res.success && res.paise !== undefined && res.paise >= 100 && res.paise <= 100000000;
        },
        {
          message:
            "Donation amount must be between ₹1.00 and ₹10,00,000.00 with valid decimal format",
        }
      ),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .default("INR")
      .refine((val) => val === "INR", {
        message: "Only INR currency is currently supported for Razorpay online donations",
      }),
    purpose: z
      .string()
      .trim()
      .max(200, "Donation purpose cannot exceed 200 characters")
      .default("Festival & Puja Online Donation"),
    eventId: z
      .string()
      .trim()
      .regex(/^[a-f\d]{24}$/i, "Invalid festival event ID format")
      .optional()
      .or(z.literal("")),
    donorName: z
      .string()
      .trim()
      .min(1, "Donor name is required")
      .max(120, "Donor name cannot exceed 120 characters"),
    donorEmail: z
      .string()
      .trim()
      .email("Invalid email address format")
      .optional()
      .or(z.literal("")),
    donorPhone: z
      .string()
      .trim()
      .max(20, "Phone number cannot exceed 20 characters")
      .optional()
      .or(z.literal("")),
    isAnonymous: z.boolean().default(false),
    idempotencyKey: z
      .string()
      .trim()
      .max(100, "Idempotency key cannot exceed 100 characters")
      .optional(),
  });

/**
 * Validation schema for client checkout verification callback.
 */
export const verifyRazorpayPaymentSchema = z.object({
  razorpay_order_id: z
    .string()
    .trim()
    .min(1, "Razorpay Order ID is required"),
  razorpay_payment_id: z
    .string()
    .trim()
    .min(1, "Razorpay Payment ID is required"),
  razorpay_signature: z
    .string()
    .trim()
    .min(1, "Razorpay Signature is required"),
  donationId: z
    .string()
    .trim()
    .regex(/^[a-f\d]{24}$/i, "Invalid donation ID format")
    .optional(),
});

/**
 * Validation schema for finance manager refund initiation.
 */
export const refundPaymentSchema = z.object({
  donationId: z
    .string()
    .trim()
    .regex(/^[a-f\d]{24}$/i, "Invalid donation ID format"),
  reason: z
    .string()
    .trim()
    .max(500, "Refund reason cannot exceed 500 characters")
    .default("Donor requested refund"),
  amountPaise: z
    .number()
    .int("Refund amount in paise must be an integer")
    .positive("Refund amount must be positive")
    .optional(),
});
