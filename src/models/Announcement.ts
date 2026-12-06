import mongoose, { Schema, Document, Model } from "mongoose";
import type { AnnouncementStatus, AnnouncementAudience } from "@/types";

export interface IAnnouncement extends Document {
  committeeId: mongoose.Types.ObjectId;
  authorUserId: mongoose.Types.ObjectId;
  title: string;
  message: string;
  status: AnnouncementStatus;
  targetAudience: AnnouncementAudience;
  publishedAt: Date;
  expiresAt?: Date;
  destinationPath?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AnnouncementSchema = new Schema<IAnnouncement>(
  {
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: [true, "Committee is required"],
      index: true,
    },
    authorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Author user is required"],
      index: true,
    },
    title: {
      type: String,
      required: [true, "Announcement title is required"],
      trim: true,
      maxlength: [150, "Title cannot exceed 150 characters"],
    },
    message: {
      type: String,
      required: [true, "Announcement message is required"],
      trim: true,
      maxlength: [2000, "Message cannot exceed 2000 characters"],
    },
    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED", "ARCHIVED", "CANCELLED"],
      default: "PUBLISHED",
      index: true,
    },
    targetAudience: {
      type: String,
      enum: ["ALL_MEMBERS", "VOLUNTEERS", "PUBLIC"],
      default: "ALL_MEMBERS",
      index: true,
    },
    publishedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    expiresAt: {
      type: Date,
    },
    destinationPath: {
      type: String,
      trim: true,
      validate: {
        validator: function (path: string) {
          if (!path) return true;
          return (
            path.startsWith("/") &&
            !path.startsWith("//") &&
            !path.includes(":") &&
            !path.toLowerCase().includes("javascript")
          );
        },
        message: "Destination path must be a safe internal application route",
      },
    },
  },
  {
    timestamps: true,
  }
);

AnnouncementSchema.index({ committeeId: 1, status: 1, publishedAt: -1 });

export const Announcement: Model<IAnnouncement> =
  mongoose.models.Announcement ||
  mongoose.model<IAnnouncement>("Announcement", AnnouncementSchema);
