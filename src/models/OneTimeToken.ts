import mongoose, { Schema, Document, Model, Types } from "mongoose";
import type { TokenPurpose } from "@/types";

export interface IOneTimeToken extends Document {
  userId: Types.ObjectId;
  tokenHash: string;
  purpose: TokenPurpose;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
}

const OneTimeTokenSchema = new Schema<IOneTimeToken>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["EMAIL_VERIFICATION", "PASSWORD_RESET"],
      required: true,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    consumedAt: {
      type: Date,
      default: null,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

// Prevent re-compilation during Next.js hot reload
export const OneTimeToken: Model<IOneTimeToken> =
  (mongoose.models.OneTimeToken as Model<IOneTimeToken>) ||
  mongoose.model<IOneTimeToken>("OneTimeToken", OneTimeTokenSchema);
