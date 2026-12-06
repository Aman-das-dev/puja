import mongoose, { Schema, Document, Model } from "mongoose";
import type { PaymentMethod, DonationStatus } from "@/types";

export interface IDonation extends Document {
  committeeId: mongoose.Types.ObjectId;
  eventId?: mongoose.Types.ObjectId;
  donorUserId?: mongoose.Types.ObjectId;
  donorName: string;
  donorEmail?: string;
  donorPhone?: string;
  isAnonymous: boolean;
  amountPaise: number;
  currency: string;
  paymentMethod: PaymentMethod;
  purpose: string;
  donationDate: Date;
  recordedBy: mongoose.Types.ObjectId;
  status: DonationStatus;
  verifiedBy?: mongoose.Types.ObjectId;
  verifiedAt?: Date;
  receiptNumber?: string;
  transactionReference?: string;
  internalNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const DonationSchema = new Schema<IDonation>(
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
    donorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    donorName: {
      type: String,
      required: [true, "Donor name is required"],
      trim: true,
      maxlength: [120, "Donor name cannot exceed 120 characters"],
    },
    donorEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    donorPhone: {
      type: String,
      trim: true,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    amountPaise: {
      type: Number,
      required: [true, "Donation amount in minor units (paise) is required"],
      min: [100, "Minimum donation amount is ₹1 (100 paise)"],
      max: [10000000000, "Donation amount exceeds maximum permissible limit"],
      validate: {
        validator: Number.isInteger,
        message: "Donation amount must be an integer minor unit (no floating point)",
      },
    },
    currency: {
      type: String,
      default: "INR",
      uppercase: true,
      trim: true,
      enum: ["INR", "USD", "EUR", "GBP"],
    },
    paymentMethod: {
      type: String,
      required: [true, "Payment method is required"],
      enum: ["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER_OFFLINE", "RAZORPAY_ONLINE"],
      default: "CASH",
    },
    purpose: {
      type: String,
      required: [true, "Donation purpose is required"],
      trim: true,
      default: "Puja General Fund",
      maxlength: [200, "Purpose cannot exceed 200 characters"],
    },
    donationDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Recording user is required"],
      index: true,
    },
    status: {
      type: String,
      enum: [
        "PENDING_VERIFICATION",
        "VERIFIED",
        "REJECTED",
        "CANCELLED",
        "REFUNDED",
      ],
      default: "PENDING_VERIFICATION",
      index: true,
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    verifiedAt: {
      type: Date,
    },
    receiptNumber: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    transactionReference: {
      type: String,
      trim: true,
      maxlength: [100, "Transaction reference cannot exceed 100 characters"],
    },
    internalNotes: {
      type: String,
      trim: true,
      maxlength: [1000, "Internal notes cannot exceed 1000 characters"],
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for high performance multi-tenant queries & auditability
DonationSchema.index({ committeeId: 1, status: 1 });
DonationSchema.index({ committeeId: 1, donationDate: -1 });
DonationSchema.index({ committeeId: 1, eventId: 1 });
DonationSchema.index({ donorUserId: 1, createdAt: -1 });

// Ensure external transaction reference is unique per committee when provided
DonationSchema.index(
  { committeeId: 1, transactionReference: 1 },
  {
    unique: true,
    sparse: true,
    partialFilterExpression: { transactionReference: { $exists: true, $ne: "" } },
  }
);

export const Donation: Model<IDonation> =
  mongoose.models.Donation || mongoose.model<IDonation>("Donation", DonationSchema);
