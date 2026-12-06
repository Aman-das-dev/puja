import mongoose, { Schema, Document, Model } from "mongoose";
import type { NotificationCategory } from "@/types";

export interface INotification extends Document {
  recipientUserId: mongoose.Types.ObjectId;
  committeeId?: mongoose.Types.ObjectId;
  category: NotificationCategory;
  title: string;
  message: string;
  read: boolean;
  destinationPath?: string;
  deduplicationKey?: string;
  metadata?: Record<string, unknown>;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipientUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Recipient user is required"],
      index: true,
    },
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      index: true,
    },
    category: {
      type: String,
      required: [true, "Notification category is required"],
      enum: [
        "ACCOUNT",
        "MEMBERSHIP",
        "EVENT",
        "VOLUNTEER",
        "DONATION",
        "PAYMENT",
        "ANNOUNCEMENT",
        "SYSTEM",
      ],
      index: true,
    },
    title: {
      type: String,
      required: [true, "Notification title is required"],
      trim: true,
      maxlength: [120, "Title cannot exceed 120 characters"],
    },
    message: {
      type: String,
      required: [true, "Notification message is required"],
      trim: true,
      maxlength: [500, "Message cannot exceed 500 characters"],
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    destinationPath: {
      type: String,
      trim: true,
      validate: {
        validator: function (path: string) {
          if (!path) return true;
          // Must be safe relative path starting with single slash, not starting with // or external schemes
          return (
            path.startsWith("/") &&
            !path.startsWith("//") &&
            !path.includes(":") &&
            !path.toLowerCase().includes("javascript")
          );
        },
        message: "Destination path must be a safe, internal application route",
      },
    },
    deduplicationKey: {
      type: String,
      trim: true,
      sparse: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    expiresAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// High-efficiency composite query indexes
NotificationSchema.index({ recipientUserId: 1, read: 1, createdAt: -1 });
NotificationSchema.index({ recipientUserId: 1, createdAt: -1 });

// Deduplication index: prevent duplicate active notifications for the same user and key
NotificationSchema.index(
  { recipientUserId: 1, deduplicationKey: 1 },
  {
    unique: true,
    sparse: true,
    partialFilterExpression: { deduplicationKey: { $exists: true, $ne: "" } },
  }
);

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", NotificationSchema);
