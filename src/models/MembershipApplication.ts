import mongoose, { Schema, Document, Model } from "mongoose";
import type { ApplicationStatus } from "@/types";

export interface IMembershipApplication extends Document {
  userId: mongoose.Types.ObjectId;
  committeeId: mongoose.Types.ObjectId;
  applicationNumber: string;
  fullName: string;
  phone?: string;
  address?: string;
  message?: string;
  status: ApplicationStatus;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  reviewNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const MembershipApplicationSchema = new Schema<IMembershipApplication>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User reference is required"],
      index: true,
    },
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: [true, "Committee reference is required"],
      index: true,
    },
    applicationNumber: {
      type: String,
      required: [true, "Application identifier is required"],
      trim: true,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: [2, "Full name must be at least 2 characters"],
      maxlength: [100, "Full name cannot exceed 100 characters"],
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, "Phone number cannot exceed 20 characters"],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [250, "Address cannot exceed 250 characters"],
    },
    message: {
      type: String,
      trim: true,
      maxlength: [500, "Statement/message cannot exceed 500 characters"],
    },
    status: {
      type: String,
      enum: {
        values: ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"],
        message: "{VALUE} is not a valid application status",
      },
      default: "PENDING",
      index: true,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    reviewedAt: {
      type: Date,
    },
    reviewNote: {
      type: String,
      trim: true,
      maxlength: [500, "Review note cannot exceed 500 characters"],
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
MembershipApplicationSchema.index({ committeeId: 1, status: 1 });
MembershipApplicationSchema.index({ committeeId: 1, applicationNumber: 1 }, { unique: true });

// Partial unique index preventing conflicting multiple PENDING applications for the same user and committee
MembershipApplicationSchema.index(
  { userId: 1, committeeId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "PENDING" },
  }
);

export const MembershipApplication: Model<IMembershipApplication> =
  mongoose.models.MembershipApplication ||
  mongoose.model<IMembershipApplication>(
    "MembershipApplication",
    MembershipApplicationSchema
  );
