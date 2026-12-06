import { z } from "zod";

/**
 * Validation schema for submitting a committee membership application.
 */
export const applyMembershipSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(100, "Full name cannot exceed 100 characters"),
  phone: z
    .string()
    .trim()
    .max(20, "Phone number cannot exceed 20 characters")
    .optional()
    .or(z.literal("")),
  address: z
    .string()
    .trim()
    .max(250, "Address cannot exceed 250 characters")
    .optional()
    .or(z.literal("")),
  message: z
    .string()
    .trim()
    .max(500, "Statement or reason cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export type ApplyMembershipInput = z.infer<typeof applyMembershipSchema>;

/**
 * Validation schema for administrator review of a membership application.
 */
export const reviewApplicationSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"], {
    message: "Action must be either APPROVE or REJECT",
  }),
  reviewNote: z
    .string()
    .trim()
    .max(500, "Review note cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export type ReviewApplicationInput = z.infer<typeof reviewApplicationSchema>;

/**
 * Validation schema for administrator updating membership record status.
 */
export const updateMembershipStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "REVOKED"], {
    message: "Status must be ACTIVE, SUSPENDED, or REVOKED",
  }),
  reason: z
    .string()
    .trim()
    .max(500, "Reason cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export type UpdateMembershipStatusInput = z.infer<typeof updateMembershipStatusSchema>;
