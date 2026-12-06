import mongoose, { Schema, Document, Model } from "mongoose";
import type { ShiftStatus } from "@/types";

export interface IShift extends Document {
  committeeId: mongoose.Types.ObjectId;
  eventId?: mongoose.Types.ObjectId;
  title: string;
  responsibility: string;
  description: string;
  startDate: Date;
  endDate: Date;
  timeZone: string;
  venue: string;
  requiredVolunteers: number;
  assignedVolunteerIds: mongoose.Types.ObjectId[];
  status: ShiftStatus;
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ShiftSchema = new Schema<IShift>(
  {
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: [true, "Committee is required"],
      index: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      index: true,
    },
    title: {
      type: String,
      required: [true, "Shift title is required"],
      trim: true,
      minlength: [2, "Shift title must be at least 2 characters"],
      maxlength: [150, "Shift title cannot exceed 150 characters"],
    },
    responsibility: {
      type: String,
      required: [true, "Shift responsibility/department is required"],
      trim: true,
      maxlength: [100, "Responsibility cannot exceed 100 characters"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: [2000, "Description cannot exceed 2000 characters"],
    },
    startDate: {
      type: Date,
      required: [true, "Start date and time is required"],
      index: true,
    },
    endDate: {
      type: Date,
      required: [true, "End date and time is required"],
    },
    timeZone: {
      type: String,
      default: "Asia/Kolkata",
      trim: true,
    },
    venue: {
      type: String,
      required: [true, "Venue/location is required"],
      trim: true,
      maxlength: [200, "Venue cannot exceed 200 characters"],
    },
    requiredVolunteers: {
      type: Number,
      required: [true, "Required volunteers capacity is required"],
      min: [1, "Shift must require at least 1 volunteer"],
    },
    assignedVolunteerIds: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    status: {
      type: String,
      enum: {
        values: ["OPEN", "FILLED", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
        message: "{VALUE} is not a valid shift status",
      },
      default: "OPEN",
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Created by user reference is required"],
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
ShiftSchema.index({ committeeId: 1, status: 1, startDate: 1 });
ShiftSchema.index({ committeeId: 1, eventId: 1 });
ShiftSchema.index({ startDate: 1, endDate: 1 });

export const Shift: Model<IShift> =
  mongoose.models.Shift || mongoose.model<IShift>("Shift", ShiftSchema);
