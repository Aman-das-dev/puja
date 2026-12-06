import mongoose, { Schema, Document, Model } from "mongoose";
import type { VolunteerAssignmentStatus } from "@/types";

export interface IVolunteerAssignment extends Document {
  userId: mongoose.Types.ObjectId;
  committeeId: mongoose.Types.ObjectId;
  eventId?: mongoose.Types.ObjectId;
  assignedResponsibility: string;
  notes?: string;
  status: VolunteerAssignmentStatus;
  assignedAt: Date;
  assignedBy: mongoose.Types.ObjectId;
  endDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const VolunteerAssignmentSchema = new Schema<IVolunteerAssignment>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Volunteer user reference is required"],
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
    assignedResponsibility: {
      type: String,
      required: [true, "Assigned responsibility is required"],
      trim: true,
      maxlength: [100, "Responsibility cannot exceed 100 characters"],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, "Notes cannot exceed 500 characters"],
    },
    status: {
      type: String,
      enum: {
        values: ["ACTIVE", "INACTIVE", "COMPLETED"],
        message: "{VALUE} is not a valid assignment status",
      },
      default: "ACTIVE",
      index: true,
    },
    assignedAt: {
      type: Date,
      default: Date.now,
    },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Assigning coordinator reference is required"],
    },
    endDate: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
VolunteerAssignmentSchema.index({ committeeId: 1, status: 1 });
VolunteerAssignmentSchema.index({ userId: 1, committeeId: 1 });

export const VolunteerAssignment: Model<IVolunteerAssignment> =
  mongoose.models.VolunteerAssignment ||
  mongoose.model<IVolunteerAssignment>(
    "VolunteerAssignment",
    VolunteerAssignmentSchema
  );
