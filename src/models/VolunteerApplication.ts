import mongoose, { Schema, Document, Model } from "mongoose";
import type { VolunteerApplicationStatus } from "@/types";

export interface IVolunteerApplication extends Document {
  userId: mongoose.Types.ObjectId;
  committeeId: mongoose.Types.ObjectId;
  eventId?: mongoose.Types.ObjectId;
  areasOfInterest: string[];
  skills?: string;
  availabilityNotes?: string;
  status: VolunteerApplicationStatus;
  submittedAt: Date;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const VolunteerApplicationSchema = new Schema<IVolunteerApplication>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Applicant user reference is required"],
      index: true,
    },
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: [true, "Committee reference is required"],
      index: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
    },
    areasOfInterest: {
      type: [String],
      default: [],
    },
    skills: {
      type: String,
      trim: true,
      maxlength: [500, "Skills description cannot exceed 500 characters"],
    },
    availabilityNotes: {
      type: String,
      trim: true,
      maxlength: [500, "Availability notes cannot exceed 500 characters"],
    },
    status: {
      type: String,
      enum: {
        values: ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"],
        message: "{VALUE} is not a valid volunteer application status",
      },
      default: "PENDING",
      index: true,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    reviewedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, "Rejection reason cannot exceed 500 characters"],
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
VolunteerApplicationSchema.index({ committeeId: 1, status: 1 });
VolunteerApplicationSchema.index(
  { userId: 1, committeeId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "PENDING" },
  }
);

export const VolunteerApplication: Model<IVolunteerApplication> =
  mongoose.models.VolunteerApplication ||
  mongoose.model<IVolunteerApplication>(
    "VolunteerApplication",
    VolunteerApplicationSchema
  );
