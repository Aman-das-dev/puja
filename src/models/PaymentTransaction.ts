import mongoose, { Schema, Document, Model } from "mongoose";
import type { PaymentTransactionStatus } from "@/types";

export interface IPaymentTransaction extends Document {
  committeeId: mongoose.Types.ObjectId;
  donationId: mongoose.Types.ObjectId;
  provider: "RAZORPAY";
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amountPaise: number;
  currency: string;
  status: PaymentTransactionStatus;
  idempotencyKey?: string;
  webhookEventIds: string[];
  failureCode?: string;
  failureMessage?: string;
  refundId?: string;
  refundAmountPaise?: number;
  refundStatus?: string;
  refundReason?: string;
  refundedAt?: Date;
  capturedAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentTransactionSchema = new Schema<IPaymentTransaction>(
  {
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: [true, "Committee reference is required"],
      index: true,
    },
    donationId: {
      type: Schema.Types.ObjectId,
      ref: "Donation",
      required: [true, "Donation reference is required"],
      index: true,
    },
    provider: {
      type: String,
      enum: ["RAZORPAY"],
      default: "RAZORPAY",
      required: true,
    },
    razorpayOrderId: {
      type: String,
      required: [true, "Razorpay Order ID is required"],
      unique: true,
      trim: true,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      index: true,
    },
    razorpaySignature: {
      type: String,
      trim: true,
    },
    amountPaise: {
      type: Number,
      required: [true, "Amount in minor units (paise) is required"],
      min: [100, "Minimum amount is ₹1 (100 paise)"],
      validate: {
        validator: Number.isInteger,
        message: "Amount must be an integer minor unit (paise)",
      },
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: [
        "CREATED",
        "PENDING",
        "AUTHORIZED",
        "CAPTURED",
        "FAILED",
        "CANCELLED",
        "REFUND_PENDING",
        "PARTIALLY_REFUNDED",
        "REFUNDED",
      ],
      default: "CREATED",
      index: true,
    },
    idempotencyKey: {
      type: String,
      sparse: true,
      trim: true,
      index: true,
    },
    webhookEventIds: {
      type: [String],
      default: [],
    },
    failureCode: {
      type: String,
      trim: true,
    },
    failureMessage: {
      type: String,
      trim: true,
      maxlength: [1000, "Failure message cannot exceed 1000 characters"],
    },
    refundId: {
      type: String,
      sparse: true,
      trim: true,
      index: true,
    },
    refundAmountPaise: {
      type: Number,
    },
    refundStatus: {
      type: String,
      trim: true,
    },
    refundReason: {
      type: String,
      trim: true,
      maxlength: [500, "Refund reason cannot exceed 500 characters"],
    },
    refundedAt: {
      type: Date,
    },
    capturedAt: {
      type: Date,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// High performance compound indexes
PaymentTransactionSchema.index({ committeeId: 1, status: 1 });
PaymentTransactionSchema.index({ committeeId: 1, createdAt: -1 });
PaymentTransactionSchema.index({ donationId: 1, createdAt: -1 });

export const PaymentTransaction: Model<IPaymentTransaction> =
  mongoose.models.PaymentTransaction ||
  mongoose.model<IPaymentTransaction>("PaymentTransaction", PaymentTransactionSchema);
