import { z } from "zod";

/**
 * Validates that an internal destination route is safe and prevents open redirects.
 */
export function isValidSafePath(path: string | undefined | null): boolean {
  if (path === undefined || path === null) return true;
  const trimmed = path.trim();
  if (trimmed.length === 0) return false;
  return (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.includes(":") &&
    !trimmed.includes("\\") &&
    !trimmed.toLowerCase().includes("javascript")
  );
}

/**
 * Notification listing query schema.
 */
export const notificationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  read: z
    .enum(["true", "false", "all"])
    .optional()
    .default("all"),
  category: z
    .enum([
      "ACCOUNT",
      "MEMBERSHIP",
      "EVENT",
      "VOLUNTEER",
      "DONATION",
      "PAYMENT",
      "ANNOUNCEMENT",
      "SYSTEM",
    ])
    .optional(),
});

/**
 * Patch notification state schema (mark read/unread).
 */
export const updateNotificationSchema = z.object({
  read: z.boolean(),
});

/**
 * User notification preferences update schema.
 */
export const updateNotificationPreferencesSchema = z.object({
  eventAnnouncements: z.boolean().optional(),
  volunteerUpdates: z.boolean().optional(),
  committeeAnnouncements: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
});

/**
 * Committee announcement creation schema.
 */
export const createAnnouncementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Announcement title must be at least 3 characters")
    .max(150, "Announcement title cannot exceed 150 characters"),
  message: z
    .string()
    .trim()
    .min(5, "Announcement message must be at least 5 characters")
    .max(2000, "Announcement message cannot exceed 2000 characters"),
  targetAudience: z
    .enum(["ALL_MEMBERS", "VOLUNTEERS", "PUBLIC"])
    .default("ALL_MEMBERS"),
  destinationPath: z
    .string()
    .trim()
    .refine(isValidSafePath, {
      message: "Destination path must be a safe internal relative path (e.g. /workspaces/...)",
    })
    .optional()
    .or(z.literal("")),
  expiresAt: z.string().datetime().optional().or(z.literal("")),
});
