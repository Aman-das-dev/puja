import mongoose, { Schema, Document, Model } from "mongoose";
import type { CommitteeRole, MembershipRecordStatus } from "@/types";

export interface IMembership extends Document {
  userId: mongoose.Types.ObjectId;
  committeeId: mongoose.Types.ObjectId;
  applicationId?: mongoose.Types.ObjectId;
  membershipNumber: string;
  role: CommitteeRole;
  status: MembershipRecordStatus;
  issuedAt: Date;
  validUntil?: Date;
  approvedBy: mongoose.Types.ObjectId;
  qrTokenHash: string;
  qrTokenCreatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const MembershipSchema = new Schema<IMembership>(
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
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "MembershipApplication",
    },
    membershipNumber: {
      type: String,
      required: [true, "Membership number is required"],
      trim: true,
      uppercase: true,
      index: true,
    },
    role: {
      type: String,
      enum: {
        values: [
          "COMMITTEE_ADMIN",
          "FINANCE_MANAGER",
          "VOLUNTEER_COORDINATOR",
          "COMMITTEE_MEMBER",
          "VOLUNTEER",
          "DONOR",
        ],
        message: "{VALUE} is not a valid committee role",
      },
      default: "COMMITTEE_MEMBER",
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ["ACTIVE", "SUSPENDED", "REVOKED", "EXPIRED"],
        message: "{VALUE} is not a valid membership status",
      },
      default: "ACTIVE",
      index: true,
    },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    validUntil: {
      type: Date,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Approving user is required"],
    },
    qrTokenHash: {
      type: String,
      required: [true, "QR token hash is required"],
      unique: true,
      index: true,
    },
    qrTokenCreatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Database constraints
MembershipSchema.index({ committeeId: 1, membershipNumber: 1 }, { unique: true });
MembershipSchema.index({ userId: 1, committeeId: 1 }, { unique: true });
MembershipSchema.index({ committeeId: 1, status: 1 });
MembershipSchema.index({ userId: 1, status: 1 });

export const Membership: Model<IMembership> =
  mongoose.models.Membership ||
  mongoose.model<IMembership>("Membership", MembershipSchema);
