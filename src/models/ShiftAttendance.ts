import mongoose, { Schema, Document, Model } from "mongoose";
import type { AttendanceStatus } from "@/types";

export interface IShiftAttendance extends Document {
  shiftId: mongoose.Types.ObjectId;
  committeeId: mongoose.Types.ObjectId;
  volunteerId: mongoose.Types.ObjectId;
  attendanceStatus: AttendanceStatus;
  checkInTime?: Date;
  checkOutTime?: Date;
  recordedBy: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ShiftAttendanceSchema = new Schema<IShiftAttendance>(
  {
    shiftId: {
      type: Schema.Types.ObjectId,
      ref: "Shift",
      required: [true, "Shift reference is required"],
      index: true,
    },
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: [true, "Committee reference is required"],
      index: true,
    },
    volunteerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Volunteer reference is required"],
      index: true,
    },
    attendanceStatus: {
      type: String,
      enum: {
        values: ["NOT_MARKED", "PRESENT", "LATE", "ABSENT", "EXCUSED"],
        message: "{VALUE} is not a valid attendance status",
      },
      default: "NOT_MARKED",
      index: true,
    },
    checkInTime: {
      type: Date,
    },
    checkOutTime: {
      type: Date,
    },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Recording coordinator reference is required"],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, "Notes cannot exceed 500 characters"],
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index ensuring one attendance record per volunteer per shift
ShiftAttendanceSchema.index({ shiftId: 1, volunteerId: 1 }, { unique: true });
ShiftAttendanceSchema.index({ committeeId: 1, shiftId: 1 });
ShiftAttendanceSchema.index({ volunteerId: 1, committeeId: 1 });

export const ShiftAttendance: Model<IShiftAttendance> =
  mongoose.models.ShiftAttendance ||
  mongoose.model<IShiftAttendance>("ShiftAttendance", ShiftAttendanceSchema);
