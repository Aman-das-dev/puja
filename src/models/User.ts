import mongoose, { Schema, Document, Model } from "mongoose";
import type { GlobalRole, RegistrationCategory, AccountStatus } from "@/types";

export interface IUser extends Document {
  name: string;
  email: string;
  normalizedEmail: string;
  passwordHash: string;
  phone?: string;
  emailVerifiedAt: Date | null;
  globalRole: GlobalRole;
  registrationCategory: RegistrationCategory;
  accountStatus: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
  lastLoginAt?: Date | null;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [100, "Name cannot exceed 100 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
    },
    normalizedEmail: {
      type: String,
      required: [true, "Normalized email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, "Password hash is required"],
    },
    phone: {
      type: String,
      trim: true,
      default: undefined,
    },
    emailVerifiedAt: {
      type: Date,
      default: null,
    },
    globalRole: {
      type: String,
      enum: ["SUPER_ADMIN", "USER"],
      default: "USER",
      required: true,
    },
    registrationCategory: {
      type: String,
      enum: ["COMMITTEE_MEMBER", "VOLUNTEER", "DONOR"],
      required: [true, "Registration category is required"],
    },
    accountStatus: {
      type: String,
      enum: ["PENDING_EMAIL_VERIFICATION", "ACTIVE", "SUSPENDED"],
      default: "PENDING_EMAIL_VERIFICATION",
      required: true,
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent re-compilation during Next.js hot reload
export const User: Model<IUser> =
  (mongoose.models.User as Model<IUser>) ||
  mongoose.model<IUser>("User", UserSchema);
