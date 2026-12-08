import mongoose from "mongoose";
import { Notification, type INotification } from "@/models/Notification";
import { NotificationPreference } from "@/models/NotificationPreference";
import { User } from "@/models/User";
import { isValidSafePath } from "@/lib/validation/notification";
import { getTransporter } from "@/lib/email/email-service";
import { getServerEnv } from "@/lib/env";
import type {
  NotificationCategory,
  SafeNotification,
  SafeNotificationPreference,
} from "@/types";

export interface CreateNotificationInput {
  recipientUserId: string | mongoose.Types.ObjectId;
  committeeId?: string | mongoose.Types.ObjectId;
  category: NotificationCategory;
  title: string;
  message: string;
  destinationPath?: string;
  deduplicationKey?: string;
  metadata?: Record<string, unknown>;
  sendEmail?: boolean;
  emailSubject?: string;
  emailBodyText?: string;
}

export interface NotificationResult {
  success: boolean;
  notificationId?: string;
  deduplicated?: boolean;
  emailSent?: boolean;
  error?: string;
}

/**
 * Transforms a Mongoose Notification document into a safe sanitized API response.
 */
export function toSafeNotification(
  doc: INotification,
  committee?: { name: string; slug: string } | null
): SafeNotification {
  return {
    id: doc._id.toString(),
    recipientUserId: doc.recipientUserId.toString(),
    committeeId: doc.committeeId?.toString(),
    committeeName: committee?.name,
    committeeSlug: committee?.slug,
    category: doc.category,
    title: doc.title,
    message: doc.message,
    read: doc.read,
    destinationPath: doc.destinationPath,
    metadata: doc.metadata,
    createdAt: doc.createdAt.toISOString(),
  };
}

/**
 * Retrieves a user's notification preferences with sensible defaults.
 */
export async function getUserNotificationPreferences(
  userId: string | mongoose.Types.ObjectId
): Promise<SafeNotificationPreference> {
  let pref = await NotificationPreference.findOne({ userId });
  if (!pref) {
    pref = await NotificationPreference.create({
      userId,
      eventAnnouncements: true,
      volunteerUpdates: true,
      committeeAnnouncements: true,
      emailNotifications: true,
    });
  }

  return {
    id: pref._id.toString(),
    userId: pref.userId.toString(),
    eventAnnouncements: pref.eventAnnouncements,
    volunteerUpdates: pref.volunteerUpdates,
    committeeAnnouncements: pref.committeeAnnouncements,
    emailNotifications: pref.emailNotifications,
    updatedAt: pref.updatedAt.toISOString(),
  };
}

/**
 * Centralized service to deliver in-app notifications and transactional emails with deduplication.
 */
export async function sendNotification(
  input: CreateNotificationInput
): Promise<NotificationResult> {
  try {
    const {
      recipientUserId,
      committeeId,
      category,
      title,
      message,
      destinationPath,
      deduplicationKey,
      metadata,
      sendEmail,
      emailSubject,
      emailBodyText,
    } = input;

    // 1. Validate destination path
    let safePath = destinationPath;
    if (safePath && !isValidSafePath(safePath)) {
      console.warn(`Unsafe destination path rejected: ${safePath}`);
      safePath = undefined;
    }

    // 2. Check user notification preferences for non-essential categories
    const prefs = await getUserNotificationPreferences(recipientUserId);

    if (category === "EVENT" && !prefs.eventAnnouncements) {
      return { success: true, deduplicated: false };
    }
    if (category === "VOLUNTEER" && !prefs.volunteerUpdates) {
      return { success: true, deduplicated: false };
    }
    if (category === "ANNOUNCEMENT" && !prefs.committeeAnnouncements) {
      return { success: true, deduplicated: false };
    }

    // 3. Deduplication Check
    if (deduplicationKey) {
      const existing = await Notification.findOne({
        recipientUserId,
        deduplicationKey,
      });

      if (existing) {
        return {
          success: true,
          notificationId: existing._id.toString(),
          deduplicated: true,
        };
      }
    }

    // 4. Create In-App Notification
    let notificationDoc: INotification;
    try {
      notificationDoc = await Notification.create({
        recipientUserId,
        committeeId: committeeId || undefined,
        category,
        title,
        message,
        destinationPath: safePath,
        deduplicationKey: deduplicationKey || undefined,
        metadata: metadata || {},
        read: false,
      });
    } catch (createErr: unknown) {
      // Catch concurrent duplicate key insert on deduplicationKey
      const mongoErr = createErr as { code?: number };
      if (mongoErr?.code === 11000 && deduplicationKey) {
        const existing = await Notification.findOne({
          recipientUserId,
          deduplicationKey,
        });
        return {
          success: true,
          notificationId: existing?._id.toString(),
          deduplicated: true,
        };
      }
      throw createErr;
    }

    // 5. Optional / Transactional Email Delivery
    let emailSent = false;
    const isEssentialAccountNotice = category === "ACCOUNT" || category === "PAYMENT";
    const shouldDispatchEmail = (sendEmail || isEssentialAccountNotice) && prefs.emailNotifications;

    if (shouldDispatchEmail) {
      try {
        const user = await User.findById(recipientUserId);
        if (user && user.email) {
          const transporter = getTransporter();
          const env = getServerEnv();

          const subject = emailSubject || `[PujaSphere] ${title}`;
          const text =
            emailBodyText ||
            `Hello ${user.name},\n\n${title}\n\n${message}\n\nVisit PujaSphere to view more: ${env.APP_URL}${safePath || ""}`;

          if (transporter) {
            await transporter.sendMail({
              from: env.EMAIL_FROM,
              to: user.email,
              subject,
              text,
            });
            emailSent = true;
          } else {
            // Missing email configuration does not produce a false delivery-success result
            emailSent = false;
          }
        }
      } catch (emailErr: unknown) {
        // Safe logging without credentials
        console.error("Non-fatal email notification delivery error:", emailErr instanceof Error ? emailErr.message : "Delivery failure");
      }
    }

    return {
      success: true,
      notificationId: notificationDoc._id.toString(),
      deduplicated: false,
      emailSent,
    };
  } catch (error: unknown) {
    console.error("Failed to deliver notification:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Notification delivery failed",
    };
  }
}
