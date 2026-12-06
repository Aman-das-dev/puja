import mongoose, { Schema, Document, Model } from "mongoose";

export interface IReceiptSequence extends Document {
  committeeId: mongoose.Types.ObjectId;
  year: number;
  seq: number;
  createdAt: Date;
  updatedAt: Date;
}

const ReceiptSequenceSchema = new Schema<IReceiptSequence>(
  {
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: true,
      index: true,
    },
    year: {
      type: Number,
      required: true,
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

ReceiptSequenceSchema.index({ committeeId: 1, year: 1 }, { unique: true });

export const ReceiptSequence: Model<IReceiptSequence> =
  mongoose.models.ReceiptSequence ||
  mongoose.model<IReceiptSequence>("ReceiptSequence", ReceiptSequenceSchema);

/**
 * Atomically allocates the next sequential receipt number for a committee.
 * Concurrency-safe via MongoDB findOneAndUpdate with $inc.
 */
export async function getNextReceiptNumber(
  committeeId: mongoose.Types.ObjectId,
  committeeSlug: string
): Promise<string> {
  const year = new Date().getFullYear();
  const counter = await ReceiptSequence.findOneAndUpdate(
    { committeeId, year },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const prefix = (committeeSlug || "PUJA")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, 6)
    .toUpperCase();
  const paddedSeq = String(counter.seq).padStart(4, "0");
  return `REC-${prefix}-${year}-${paddedSeq}`;
}
