import { z } from "zod";

export const eventTypesEnum = [
  "PUJA_CEREMONY",
  "FESTIVAL",
  "CULTURAL_PROGRAM",
  "PROCESSION",
  "COMMUNITY_MEETING",
  "WORKSHOP",
  "ANNOUNCEMENT",
  "OTHER",
] as const;

export const festivalTypesEnum = [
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
] as const;

export const eventVisibilityEnum = ["PUBLIC", "COMMITTEE_ONLY"] as const;

export const eventStatusEnum = [
  "DRAFT",
  "PUBLISHED",
  "CANCELLED",
  "COMPLETED",
] as const;

export const createEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Event title must be at least 2 characters")
      .max(150, "Event title cannot exceed 150 characters"),
    description: z
      .string()
      .trim()
      .min(5, "Description must be at least 5 characters")
      .max(3000, "Description cannot exceed 3000 characters"),
    eventType: z.enum(eventTypesEnum, {
      message: "Please select a valid event type",
    }),
    festivalType: z.enum(festivalTypesEnum, {
      message: "Please select a valid festival type",
    }),
    customFestivalName: z
      .string()
      .trim()
      .max(100, "Custom festival name cannot exceed 100 characters")
      .optional()
      .or(z.literal("")),
    startDate: z
      .string()
      .min(1, "Start date and time is required")
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid start date format",
      }),
    endDate: z
      .string()
      .min(1, "End date and time is required")
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid end date format",
      }),
    timeZone: z
      .string()
      .trim()
      .default("Asia/Kolkata"),
    venueName: z
      .string()
      .trim()
      .min(2, "Venue name must be at least 2 characters")
      .max(150, "Venue name cannot exceed 150 characters"),
    venueAddress: z
      .string()
      .trim()
      .min(2, "Venue address must be at least 2 characters")
      .max(300, "Venue address cannot exceed 300 characters"),
    mapUrl: z
      .string()
      .trim()
      .url("Map URL must be a valid web link")
      .optional()
      .or(z.literal("")),
    coverImageUrl: z
      .string()
      .trim()
      .url("Cover image URL must be a valid web link")
      .optional()
      .or(z.literal("")),
    visibility: z.enum(eventVisibilityEnum).default("PUBLIC"),
    status: z.enum(eventStatusEnum).default("DRAFT"),
  })
  .refine(
    (data) => {
      const start = new Date(data.startDate).getTime();
      const end = new Date(data.endDate).getTime();
      return end >= start;
    },
    {
      message: "End date and time cannot be earlier than start date and time",
      path: ["endDate"],
    }
  )
  .refine(
    (data) => {
      if (
        (data.festivalType === "CUSTOM" || data.festivalType === "OTHER") &&
        (!data.customFestivalName || data.customFestivalName.trim().length === 0)
      ) {
        return false;
      }
      return true;
    },
    {
      message: "Please provide a festival name for Custom or Other festival type",
      path: ["customFestivalName"],
    }
  );

export const updateEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, "Event title must be at least 2 characters")
      .max(150, "Event title cannot exceed 150 characters")
      .optional(),
    description: z
      .string()
      .trim()
      .min(5, "Description must be at least 5 characters")
      .max(3000, "Description cannot exceed 3000 characters")
      .optional(),
    eventType: z.enum(eventTypesEnum).optional(),
    festivalType: z.enum(festivalTypesEnum).optional(),
    customFestivalName: z
      .string()
      .trim()
      .max(100, "Custom festival name cannot exceed 100 characters")
      .optional()
      .or(z.literal("")),
    startDate: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid start date format",
      })
      .optional(),
    endDate: z
      .string()
      .refine((val) => !isNaN(Date.parse(val)), {
        message: "Invalid end date format",
      })
      .optional(),
    timeZone: z.string().trim().optional(),
    venueName: z
      .string()
      .trim()
      .min(2, "Venue name must be at least 2 characters")
      .max(150, "Venue name cannot exceed 150 characters")
      .optional(),
    venueAddress: z
      .string()
      .trim()
      .min(2, "Venue address must be at least 2 characters")
      .max(300, "Venue address cannot exceed 300 characters")
      .optional(),
    mapUrl: z
      .string()
      .trim()
      .url("Map URL must be a valid web link")
      .optional()
      .or(z.literal("")),
    coverImageUrl: z
      .string()
      .trim()
      .url("Cover image URL must be a valid web link")
      .optional()
      .or(z.literal("")),
    visibility: z.enum(eventVisibilityEnum).optional(),
    status: z.enum(eventStatusEnum).optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        const start = new Date(data.startDate).getTime();
        const end = new Date(data.endDate).getTime();
        return end >= start;
      }
      return true;
    },
    {
      message: "End date and time cannot be earlier than start date and time",
      path: ["endDate"],
    }
  );

export const eventQuerySchema = z.object({
  status: z.enum(eventStatusEnum).optional(),
  eventType: z.enum(eventTypesEnum).optional(),
  festivalType: z.enum(festivalTypesEnum).optional(),
  search: z.string().trim().optional(),
  timeFilter: z.enum(["upcoming", "past", "all"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventQueryInput = z.infer<typeof eventQuerySchema>;
