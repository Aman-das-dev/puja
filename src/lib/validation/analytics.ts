import { z } from "zod";

export const committeeAnalyticsQuerySchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  eventId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID format").optional(),
});

export type CommitteeAnalyticsQueryInput = z.infer<typeof committeeAnalyticsQuerySchema>;

export const committeeReportQuerySchema = z.object({
  type: z.enum(["members", "events", "volunteers", "finance"]).default("members"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  status: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CommitteeReportQueryInput = z.infer<typeof committeeReportQuerySchema>;
