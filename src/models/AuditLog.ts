import mongoose, { Schema, Document, Model } from "mongoose";
import type { AuditLogAction } from "@/types";

export interface IAuditLog extends Document {
  userId: mongoose.Types.ObjectId;
  committeeId?: mongoose.Types.ObjectId;
  action: AuditLogAction;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Acting user is required"],
      index: true,
    },
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      index: true,
    },
    action: {
      type: String,
      required: [true, "Audit action is required"],
      index: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

AuditLogSchema.index({ committeeId: 1, createdAt: -1 });
AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog ||
  mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
