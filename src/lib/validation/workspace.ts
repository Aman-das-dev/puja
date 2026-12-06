import { z } from "zod";
import type { FestivalType } from "@/types";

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

export const createWorkspaceSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Committee name must be at least 3 characters")
      .max(100, "Committee name cannot exceed 100 characters"),
    description: z
      .string()
      .trim()
      .max(1000, "Description cannot exceed 1000 characters")
      .optional()
      .or(z.literal("")),
    festivalTypes: z
      .array(z.enum(festivalTypesEnum, { message: "Invalid festival category" }))
      .min(1, "Please select at least one festival category"),
    customFestivalName: z
      .string()
      .trim()
      .max(100, "Custom festival name cannot exceed 100 characters")
      .optional()
      .or(z.literal("")),
    city: z
      .string()
      .trim()
      .min(2, "City is required")
      .max(100, "City cannot exceed 100 characters"),
    state: z
      .string()
      .trim()
      .min(2, "State is required")
      .max(100, "State cannot exceed 100 characters"),
    country: z
      .string()
      .trim()
      .min(2, "Country is required")
      .max(100, "Country cannot exceed 100 characters")
      .default("India"),
    address: z
      .string()
      .trim()
      .max(255, "Address cannot exceed 255 characters")
      .optional()
      .or(z.literal("")),
    contactEmail: z
      .string()
      .trim()
      .email("Please provide a valid contact email")
      .max(255)
      .optional()
      .or(z.literal("")),
    contactPhone: z
      .string()
      .trim()
      .max(20, "Phone number is too long")
      .optional()
      .or(z.literal("")),
    logoUrl: z
      .string()
      .trim()
      .max(500)
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => {
      if (data.festivalTypes.includes("CUSTOM" as FestivalType)) {
        return !!data.customFestivalName && data.customFestivalName.length > 0;
      }
      return true;
    },
    {
      message: "Custom festival name is required when 'Custom Festival' is selected",
      path: ["customFestivalName"],
    }
  );

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;

export const updateWorkspaceSettingsSchema = z
  .object({
    description: z
      .string()
      .trim()
      .max(1000, "Description cannot exceed 1000 characters")
      .optional()
      .or(z.literal("")),
    city: z
      .string()
      .trim()
      .min(2, "City must be at least 2 characters")
      .max(100, "City cannot exceed 100 characters")
      .optional(),
    state: z
      .string()
      .trim()
      .min(2, "State must be at least 2 characters")
      .max(100, "State cannot exceed 100 characters")
      .optional(),
    address: z
      .string()
      .trim()
      .max(255, "Address cannot exceed 255 characters")
      .optional()
      .or(z.literal("")),
    contactEmail: z
      .string()
      .trim()
      .email("Please provide a valid email")
      .max(255)
      .optional()
      .or(z.literal("")),
    contactPhone: z
      .string()
      .trim()
      .max(20, "Phone number is too long")
      .optional()
      .or(z.literal("")),
    festivalTypes: z
      .array(z.enum(festivalTypesEnum))
      .min(1, "Please select at least one festival category")
      .optional(),
    customFestivalName: z
      .string()
      .trim()
      .max(100)
      .optional()
      .or(z.literal("")),
    logoUrl: z
      .string()
      .trim()
      .max(500)
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => {
      if (data.festivalTypes?.includes("CUSTOM" as FestivalType)) {
        return !!data.customFestivalName && data.customFestivalName.length > 0;
      }
      return true;
    },
    {
      message: "Custom festival name is required when 'Custom Festival' is selected",
      path: ["customFestivalName"],
    }
  );

export type UpdateWorkspaceSettingsInput = z.infer<
  typeof updateWorkspaceSettingsSchema
>;
