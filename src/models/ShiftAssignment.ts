import mongoose, { Schema, Document, Model } from "mongoose";

export interface IShiftAssignment extends Document {
  shiftId: mongoose.Types.ObjectId;
  committeeId: mongoose.Types.ObjectId;
  volunteerId: mongoose.Types.ObjectId;
  status: "ASSIGNED" | "COMPLETED" | "CANCELLED";
  assignedBy: mongoose.Types.ObjectId;
  assignedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ShiftAssignmentSchema = new Schema<IShiftAssignment>(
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
    status: {
      type: String,
      enum: {
        values: ["ASSIGNED", "COMPLETED", "CANCELLED"],
        message: "{VALUE} is not a valid shift assignment status",
      },
      default: "ASSIGNED",
      index: true,
    },
    assignedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Assigning user reference is required"],
    },
    assignedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index ensuring no volunteer is assigned twice to the same shift
ShiftAssignmentSchema.index({ shiftId: 1, volunteerId: 1 }, { unique: true });
ShiftAssignmentSchema.index({ volunteerId: 1, committeeId: 1, status: 1 });
ShiftAssignmentSchema.index({ committeeId: 1, status: 1 });

export const ShiftAssignment: Model<IShiftAssignment> =
  mongoose.models.ShiftAssignment ||
  mongoose.model<IShiftAssignment>("ShiftAssignment", ShiftAssignmentSchema);
