import { z } from "zod";

export const paymentMethods = [
  "CASH",
  "UPI",
  "BANK_TRANSFER",
  "CHEQUE",
  "OTHER_OFFLINE",
] as const;

export const donationStatuses = [
  "PENDING_VERIFICATION",
  "VERIFIED",
  "REJECTED",
  "CANCELLED",
  "REFUNDED",
] as const;

export const expenseCategories = [
  "DECORATION",
  "PRASAD_AND_FOOD",
  "VENUE",
  "SOUND_AND_LIGHTING",
  "LOGISTICS",
  "UTILITIES",
  "CLEANING",
  "SECURITY",
  "CULTURAL_PROGRAM",
  "OTHER",
] as const;

export const expenseStatuses = [
  "PENDING_APPROVAL",
  "APPROVED",
  "REJECTED",
  "CORRECTED",
] as const;

/**
 * Safely parses any number or string currency representation to integer minor units (paise).
 * Avoids JavaScript floating-point arithmetic errors.
 */
export function parseToPaise(val: unknown): {
  success: boolean;
  paise?: number;
  error?: string;
} {
  if (val === undefined || val === null || val === "") {
    return { success: false, error: "Amount is required" };
  }

  let str: string;
  if (typeof val === "number") {
    if (isNaN(val) || !isFinite(val) || val <= 0) {
      return { success: false, error: "Amount must be a positive number" };
    }
    // Limit to 2 decimal places string
    str = val.toFixed(2);
  } else if (typeof val === "string") {
    str = val.trim();
  } else {
    return { success: false, error: "Invalid amount representation" };
  }

  if (!/^\d+(\.\d{1,2})?$/.test(str)) {
    return {
      success: false,
      error: "Amount must be a positive number with at most 2 decimal places",
    };
  }

  const [wholePart, fracPart = ""] = str.split(".");
  const whole = parseInt(wholePart, 10);
  if (isNaN(whole) || whole < 0) {
    return { success: false, error: "Malformed amount integer value" };
  }

  const frac = parseInt(fracPart.padEnd(2, "0").slice(0, 2), 10);
  const paise = whole * 100 + frac;

  if (paise < 100) {
    return { success: false, error: "Minimum amount is ₹1.00 (100 paise)" };
  }

  if (paise > 10000000000) {
    return {
      success: false,
      error: "Amount exceeds maximum permissible limit of ₹10,00,00,000",
    };
  }

  return { success: true, paise };
}

/**
 * Formats integer paise into clean currency string with symbol (e.g. ₹1,250.00).
 */
export function formatCurrencyPaise(paise: number, currency = "INR"): string {
  const symbol = currency === "INR" ? "₹" : `${currency} `;
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const wholeStr = whole.toLocaleString("en-IN");
  return `${sign}${symbol}${wholeStr}.${frac}`;
}

/**
 * Zod custom transformer for monetary inputs.
 * Accepts either a number (e.g. 500) or standard string (e.g. "500.50") or integer paise.
 */
const amountPaiseSchema = z.union([z.number(), z.string()]).superRefine((val, ctx) => {
  const result = parseToPaise(val);
  if (!result.success) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: result.error || "Invalid monetary amount",
    });
  }
}).transform((val) => {
  const result = parseToPaise(val);
  return result.paise!;
});

export const recordDonationSchema = z.object({
  eventId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
    .optional()
    .or(z.literal("")),
  donorUserId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid donor user ID")
    .optional()
    .or(z.literal("")),
  donorName: z
    .string()
    .max(120, "Donor name cannot exceed 120 characters")
    .optional()
    .default("Anonymous Donor"),
  donorEmail: z
    .string()
    .email("Invalid email address")
    .optional()
    .or(z.literal("")),
  donorPhone: z
    .string()
    .max(20, "Phone number cannot exceed 20 characters")
    .optional()
    .or(z.literal("")),
  isAnonymous: z.boolean().optional().default(false),
  amount: amountPaiseSchema,
  currency: z.string().default("INR"),
  paymentMethod: z.enum(paymentMethods, {
    message: "Invalid payment method",
  }),
  purpose: z
    .string()
    .min(2, "Purpose must be at least 2 characters")
    .max(200, "Purpose cannot exceed 200 characters")
    .default("Puja General Fund"),
  donationDate: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/).optional()),
  transactionReference: z
    .string()
    .max(100, "Transaction reference cannot exceed 100 characters")
    .optional()
    .or(z.literal("")),
  internalNotes: z
    .string()
    .max(1000, "Internal notes cannot exceed 1000 characters")
    .optional()
    .or(z.literal("")),
});

export const updateDonationStatusSchema = z.object({
  status: z.enum(donationStatuses, {
    message: "Invalid donation status",
  }),
  internalNotes: z
    .string()
    .max(1000, "Internal notes cannot exceed 1000 characters")
    .optional()
    .or(z.literal("")),
});

export const recordExpenseSchema = z.object({
  eventId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
    .optional()
    .or(z.literal("")),
  expenseReference: z
    .string()
    .max(100, "Expense reference cannot exceed 100 characters")
    .optional()
    .or(z.literal("")),
  category: z.enum(expenseCategories, {
    message: "Invalid expense category",
  }),
  description: z
    .string()
    .min(3, "Description must be at least 3 characters")
    .max(500, "Description cannot exceed 500 characters"),
  amount: amountPaiseSchema,
  currency: z.string().default("INR"),
  paymentMethod: z.enum(paymentMethods, {
    message: "Invalid payment method",
  }),
  expenseDate: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/).optional()),
  documentReference: z
    .string()
    .max(200, "Document reference cannot exceed 200 characters")
    .optional()
    .or(z.literal("")),
  internalNotes: z
    .string()
    .max(1000, "Internal notes cannot exceed 1000 characters")
    .optional()
    .or(z.literal("")),
});

export const updateExpenseStatusSchema = z.object({
  status: z.enum(expenseStatuses, {
    message: "Invalid expense status",
  }),
  internalNotes: z
    .string()
    .max(1000, "Internal notes cannot exceed 1000 characters")
    .optional()
    .or(z.literal("")),
});
