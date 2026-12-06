import { z } from "zod";

/**
 * Consistently normalizes an email address (trimmed and lowercased).
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Password validation: min 12 chars, max 128 chars */
export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters long")
  .max(128, "Password must not exceed 128 characters");

/** Registration payload schema */
export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name cannot exceed 100 characters"),
    email: z
      .string()
      .trim()
      .email("Please provide a valid email address")
      .max(255, "Email address is too long"),
    phone: z
      .string()
      .trim()
      .max(20, "Phone number is too long")
      .optional()
      .or(z.literal("")),
    password: passwordSchema,
    confirmPassword: z.string(),
    registrationCategory: z.enum(
      ["COMMITTEE_MEMBER", "VOLUNTEER", "DONOR"],
      {
        message: "Please select a valid registration category",
      }
    ),
    termsAccepted: z
      .boolean()
      .refine((val) => val === true, "You must accept the terms and privacy policy"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

/** Login payload schema */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;

/** Email verification token payload schema */
export const verifyEmailSchema = z.object({
  token: z
    .string()
    .trim()
    .min(16, "Verification token is invalid or malformed")
    .max(128, "Verification token is invalid or malformed"),
});

export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

/** Resend email verification schema */
export const resendVerificationSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address"),
});

export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;

/** Forgot password request schema */
export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address"),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

/** Reset password submission schema */
export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(16, "Reset token is invalid or malformed")
      .max(128, "Reset token is invalid or malformed"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
