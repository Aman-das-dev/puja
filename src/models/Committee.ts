import mongoose, { Schema, Document, Model } from "mongoose";
import type { FestivalType, CommitteeStatus } from "@/types";

export interface ICommittee extends Document {
  name: string;
  slug: string;
  description?: string;
  festivalTypes: FestivalType[];
  customFestivalName?: string;
  logoUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  city: string;
  state: string;
  country: string;
  address?: string;
  createdBy: mongoose.Types.ObjectId;
  status: CommitteeStatus;
  createdAt: Date;
  updatedAt: Date;
}

const CommitteeSchema = new Schema<ICommittee>(
  {
    name: {
      type: String,
      required: [true, "Committee name is required"],
      trim: true,
      minlength: [3, "Committee name must be at least 3 characters"],
      maxlength: [100, "Committee name cannot exceed 100 characters"],
    },
    slug: {
      type: String,
      required: [true, "Committee slug is required"],
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
      default: "",
    },
    festivalTypes: {
      type: [String],
      required: [true, "At least one festival type is required"],
      validate: {
        validator: (v: string[]) => Array.isArray(v) && v.length > 0,
        message: "At least one festival type must be specified",
      },
    },
    customFestivalName: {
      type: String,
      trim: true,
      maxlength: [100, "Custom festival name cannot exceed 100 characters"],
    },
    logoUrl: {
      type: String,
      trim: true,
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    contactPhone: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
      maxlength: [100, "City cannot exceed 100 characters"],
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
      maxlength: [100, "State cannot exceed 100 characters"],
    },
    country: {
      type: String,
      required: [true, "Country is required"],
      trim: true,
      default: "India",
      maxlength: [100, "Country cannot exceed 100 characters"],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [255, "Address cannot exceed 255 characters"],
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Creator reference is required"],
      index: true,
    },
    status: {
      type: String,
      enum: {
        values: ["ACTIVE", "SUSPENDED"],
        message: "{VALUE} is not a valid committee status",
      },
      default: "ACTIVE",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent re-compilation in Next.js development hot reload
export const Committee: Model<ICommittee> =
  mongoose.models.Committee || mongoose.model<ICommittee>("Committee", CommitteeSchema);
