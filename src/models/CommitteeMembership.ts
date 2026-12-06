import mongoose, { Schema, Document, Model } from "mongoose";
import type { CommitteeRole, MembershipStatus } from "@/types";

export interface ICommitteeMembership extends Document {
  userId: mongoose.Types.ObjectId;
  committeeId: mongoose.Types.ObjectId;
  role: CommitteeRole;
  status: MembershipStatus;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CommitteeMembershipSchema = new Schema<ICommitteeMembership>(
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
      required: [true, "Committee role is required"],
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ["ACTIVE", "PENDING", "SUSPENDED", "REVOKED"],
        message: "{VALUE} is not a valid membership status",
      },
      default: "ACTIVE",
      index: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index ensuring a user cannot have duplicate memberships for the same committee
CommitteeMembershipSchema.index({ userId: 1, committeeId: 1 }, { unique: true });
// Performance index for tenant authorization and listing queries
CommitteeMembershipSchema.index({ committeeId: 1, status: 1 });
CommitteeMembershipSchema.index({ userId: 1, status: 1 });

export const CommitteeMembership: Model<ICommitteeMembership> =
  mongoose.models.CommitteeMembership ||
  mongoose.model<ICommitteeMembership>("CommitteeMembership", CommitteeMembershipSchema);
