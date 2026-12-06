import mongoose, { Schema, Document, Model } from "mongoose";
import type { PaymentMethod, ExpenseCategory, ExpenseStatus } from "@/types";

export interface IExpense extends Document {
  committeeId: mongoose.Types.ObjectId;
  eventId?: mongoose.Types.ObjectId;
  expenseReference: string;
  category: ExpenseCategory;
  description: string;
  amountPaise: number;
  currency: string;
  paymentMethod: PaymentMethod;
  expenseDate: Date;
  recordedBy: mongoose.Types.ObjectId;
  status: ExpenseStatus;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  documentReference?: string;
  internalNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ExpenseSchema = new Schema<IExpense>(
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
    expenseReference: {
      type: String,
      required: [true, "Expense reference is required"],
      trim: true,
      maxlength: [100, "Reference cannot exceed 100 characters"],
    },
    category: {
      type: String,
      required: [true, "Expense category is required"],
      enum: [
        "DECORATION",
        "PRASAD_AND_FOOD",
        "VENUE",
        "SOUND_AND_LIGHTING",
        "LOGISTICS",
        "UTILITIES",
        "CLEANING",
        "SECURITY",
        "CULTURAL_PROGRAM",
        "OTHER",
      ],
      index: true,
    },
    description: {
      type: String,
      required: [true, "Expense description is required"],
      trim: true,
      maxlength: [500, "Description cannot exceed 500 characters"],
    },
    amountPaise: {
      type: Number,
      required: [true, "Expense amount in minor units (paise) is required"],
      min: [100, "Minimum expense amount is ₹1 (100 paise)"],
      max: [10000000000, "Expense amount exceeds maximum permissible limit"],
      validate: {
        validator: Number.isInteger,
        message: "Expense amount must be an integer minor unit (no floating point)",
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
      enum: ["CASH", "UPI", "BANK_TRANSFER", "CHEQUE", "OTHER_OFFLINE"],
      default: "CASH",
    },
    expenseDate: {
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
      enum: ["PENDING_APPROVAL", "APPROVED", "REJECTED", "CORRECTED"],
      default: "PENDING_APPROVAL",
      index: true,
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    approvedAt: {
      type: Date,
    },
    documentReference: {
      type: String,
      trim: true,
      maxlength: [200, "Document reference cannot exceed 200 characters"],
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

ExpenseSchema.index({ committeeId: 1, status: 1 });
ExpenseSchema.index({ committeeId: 1, expenseDate: -1 });
ExpenseSchema.index({ committeeId: 1, category: 1 });
ExpenseSchema.index({ committeeId: 1, eventId: 1 });

export const Expense: Model<IExpense> =
  mongoose.models.Expense || mongoose.model<IExpense>("Expense", ExpenseSchema);
