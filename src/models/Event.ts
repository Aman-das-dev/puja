import mongoose, { Schema, Document, Model } from "mongoose";
import type {
  EventType,
  FestivalType,
  EventVisibility,
  EventStatus,
} from "@/types";

export interface IEvent extends Document {
  committeeId: mongoose.Types.ObjectId;
  title: string;
  slug: string;
  description: string;
  eventType: EventType;
  festivalType: FestivalType;
  customFestivalName?: string;
  startDate: Date;
  endDate: Date;
  timeZone: string;
  venueName: string;
  venueAddress: string;
  mapUrl?: string;
  coverImageUrl?: string;
  visibility: EventVisibility;
  status: EventStatus;
  createdBy: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const EventSchema = new Schema<IEvent>(
  {
    committeeId: {
      type: Schema.Types.ObjectId,
      ref: "Committee",
      required: [true, "Committee is required"],
      index: true,
    },
    title: {
      type: String,
      required: [true, "Event title is required"],
      trim: true,
      minlength: [2, "Event title must be at least 2 characters"],
      maxlength: [150, "Event title cannot exceed 150 characters"],
    },
    slug: {
      type: String,
      required: [true, "Event slug is required"],
      trim: true,
      unique: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: [3000, "Description cannot exceed 3000 characters"],
    },
    eventType: {
      type: String,
      enum: [
        "PUJA_CEREMONY",
        "FESTIVAL",
        "CULTURAL_PROGRAM",
        "PROCESSION",
        "COMMUNITY_MEETING",
        "WORKSHOP",
        "ANNOUNCEMENT",
        "OTHER",
      ],
      default: "PUJA_CEREMONY",
      required: true,
      index: true,
    },
    festivalType: {
      type: String,
      enum: [
        "DURGA_PUJA",
        "SARASWATI_PUJA",
        "GANESH_PUJA",
        "KALI_PUJA",
        "LAKSHMI_PUJA",
        "RATH_YATRA",
        "JAGANNATH_RATH_YATRA",
        "DIWALI",
        "HOLI",
        "CUSTOM",
        "OTHER",
      ],
      required: [true, "Festival type is required"],
      index: true,
    },
    customFestivalName: {
      type: String,
      trim: true,
      maxlength: [100, "Custom festival name cannot exceed 100 characters"],
    },
    startDate: {
      type: Date,
      required: [true, "Start date and time is required"],
      index: true,
    },
    endDate: {
      type: Date,
      required: [true, "End date and time is required"],
    },
    timeZone: {
      type: String,
      default: "Asia/Kolkata",
      trim: true,
    },
    venueName: {
      type: String,
      required: [true, "Venue name is required"],
      trim: true,
      maxlength: [150, "Venue name cannot exceed 150 characters"],
    },
    venueAddress: {
      type: String,
      required: [true, "Venue address is required"],
      trim: true,
      maxlength: [300, "Venue address cannot exceed 300 characters"],
    },
    mapUrl: {
      type: String,
      trim: true,
    },
    coverImageUrl: {
      type: String,
      trim: true,
    },
    visibility: {
      type: String,
      enum: ["PUBLIC", "COMMITTEE_ONLY"],
      default: "PUBLIC",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED", "CANCELLED", "COMPLETED"],
      default: "DRAFT",
      required: true,
      index: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Creator reference is required"],
    },
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes
EventSchema.index({ committeeId: 1, status: 1, startDate: 1 });
EventSchema.index({ visibility: 1, status: 1, startDate: 1 });

export const Event: Model<IEvent> =
  mongoose.models.Event || mongoose.model<IEvent>("Event", EventSchema);
