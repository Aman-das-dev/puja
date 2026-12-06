import mongoose, { Schema, Document, Model } from "mongoose";

export interface IMembershipSequence extends Document {
  committeeId: mongoose.Types.ObjectId;
  year: number;
  prefix: string;
  seq: number;
  createdAt: Date;
  updatedAt: Date;
}

const MembershipSequenceSchema = new Schema<IMembershipSequence>(
  {
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: [true, "Committee reference is required"],
      index: true,
    },
    year: {
      type: Number,
      required: [true, "Year is required"],
    },
    prefix: {
      type: String,
      required: [true, "Prefix is required"],
      trim: true,
      uppercase: true,
    },
    seq: {
      type: Number,
      default: 0,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

MembershipSequenceSchema.index({ committeeId: 1, year: 1 }, { unique: true });

export const MembershipSequence: Model<IMembershipSequence> =
  mongoose.models.MembershipSequence ||
  mongoose.model<IMembershipSequence>(
    "MembershipSequence",
    MembershipSequenceSchema
  );
