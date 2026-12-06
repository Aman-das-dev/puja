import { z } from "zod";

export const updateUserStatusSchema = z.object({
  accountStatus: z.enum(["ACTIVE", "SUSPENDED", "PENDING_EMAIL_VERIFICATION"], {
    error: "Invalid account status value",
  }),
  reason: z.string().trim().max(500, "Reason cannot exceed 500 characters").optional(),
});

export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;

export const updateCommitteeStatusSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"], {
    error: "Invalid committee status value",
  }),
  reason: z.string().trim().max(500, "Reason cannot exceed 500 characters").optional(),
});

export type UpdateCommitteeStatusInput = z.infer<typeof updateCommitteeStatusSchema>;

export const adminUserQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  accountStatus: z.enum(["ACTIVE", "SUSPENDED", "PENDING_EMAIL_VERIFICATION"]).optional(),
  globalRole: z.enum(["SUPER_ADMIN", "USER"]).optional(),
  registrationCategory: z.enum(["COMMITTEE_MEMBER", "VOLUNTEER", "DONOR"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type AdminUserQueryInput = z.infer<typeof adminUserQuerySchema>;

export const adminCommitteeQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  festivalType: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type AdminCommitteeQueryInput = z.infer<typeof adminCommitteeQuerySchema>;

export const adminAuditLogQuerySchema = z.object({
  action: z.string().trim().optional(),
  userId: z.string().trim().optional(),
  committeeId: z.string().trim().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type AdminAuditLogQueryInput = z.infer<typeof adminAuditLogQuerySchema>;
