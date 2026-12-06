import { z } from "zod";

export const standardResponsibilities = [
  "Crowd management",
  "Decoration",
  "Prasad distribution",
  "Registration desk",
  "Information desk",
  "Queue coordination",
  "Logistics",
  "Cleanup",
  "General assistance",
] as const;

export const createVolunteerApplicationSchema = z.object({
  areasOfInterest: z
    .array(z.string().min(1, "Area of interest cannot be empty"))
    .min(1, "Please select at least one area of interest"),
  skills: z
    .string()
    .max(500, "Skills description cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
  availabilityNotes: z
    .string()
    .max(500, "Availability notes cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
  eventId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
    .optional()
    .or(z.literal("")),
});

export const reviewVolunteerApplicationSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"], {
    message: "Status must be either APPROVED or REJECTED",
  }),
  rejectionReason: z
    .string()
    .max(500, "Rejection reason cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export const createVolunteerAssignmentSchema = z.object({
  userId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid volunteer user ID"),
  assignedResponsibility: z
    .string()
    .min(2, "Responsibility must be at least 2 characters")
    .max(100, "Responsibility cannot exceed 100 characters"),
  notes: z
    .string()
    .max(500, "Notes cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
  eventId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
    .optional()
    .or(z.literal("")),
  endDate: z.string().datetime().optional().or(z.literal("")),
});

export const updateVolunteerAssignmentSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE", "COMPLETED"]).optional(),
  assignedResponsibility: z.string().min(2).max(100).optional(),
  notes: z.string().max(500).optional().or(z.literal("")),
  endDate: z.string().datetime().optional().or(z.literal("")).nullable(),
});

export const createShiftSchema = z
  .object({
    title: z
      .string()
      .min(2, "Shift title must be at least 2 characters")
      .max(150, "Shift title cannot exceed 150 characters"),
    responsibility: z
      .string()
      .min(2, "Responsibility / Department is required")
      .max(100, "Responsibility cannot exceed 100 characters"),
    description: z
      .string()
      .min(5, "Description must be at least 5 characters")
      .max(2000, "Description cannot exceed 2000 characters"),
    startDate: z.string().datetime({ message: "Invalid ISO start date and time" }),
    endDate: z.string().datetime({ message: "Invalid ISO end date and time" }),
    timeZone: z.string().default("Asia/Kolkata"),
    venue: z
      .string()
      .min(2, "Venue is required")
      .max(200, "Venue cannot exceed 200 characters"),
    requiredVolunteers: z.coerce
      .number()
      .int("Volunteer count must be an integer")
      .min(1, "Shift must require at least 1 volunteer")
      .max(500, "Cannot exceed 500 volunteers"),
    eventId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => {
      const start = new Date(data.startDate).getTime();
      const end = new Date(data.endDate).getTime();
      return !Number.isNaN(start) && !Number.isNaN(end) && end > start;
    },
    {
      message: "Shift end time must be strictly after start time",
      path: ["endDate"],
    }
  );

export const updateShiftSchema = z
  .object({
    title: z.string().min(2).max(150).optional(),
    responsibility: z.string().min(2).max(100).optional(),
    description: z.string().min(5).max(2000).optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    timeZone: z.string().optional(),
    venue: z.string().min(2).max(200).optional(),
    requiredVolunteers: z.coerce.number().int().min(1).max(500).optional(),
    eventId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid event ID")
      .optional()
      .or(z.literal(""))
      .nullable(),
    status: z
      .enum(["OPEN", "FILLED", "IN_PROGRESS", "COMPLETED", "CANCELLED"])
      .optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return new Date(data.endDate).getTime() > new Date(data.startDate).getTime();
      }
      return true;
    },
    {
      message: "Shift end time must be strictly after start time",
      path: ["endDate"],
    }
  );

export const assignShiftSchema = z.object({
  volunteerId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid volunteer user ID"),
});

export const recordAttendanceSchema = z
  .object({
    volunteerId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid volunteer user ID"),
    attendanceStatus: z.enum(
      ["NOT_MARKED", "PRESENT", "LATE", "ABSENT", "EXCUSED"],
      {
        message: "Invalid attendance status",
      }
    ),
    checkInTime: z.string().datetime().optional().or(z.literal("")).nullable(),
    checkOutTime: z.string().datetime().optional().or(z.literal("")).nullable(),
    notes: z
      .string()
      .max(500, "Notes cannot exceed 500 characters")
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => {
      if (data.checkInTime && data.checkOutTime) {
        return (
          new Date(data.checkOutTime).getTime() >=
          new Date(data.checkInTime).getTime()
        );
      }
      return true;
    },
    {
      message: "Check-out time cannot be earlier than check-in time",
      path: ["checkOutTime"],
    }
  );

export const updateAttendanceSchema = z
  .object({
    attendanceStatus: z
      .enum(["NOT_MARKED", "PRESENT", "LATE", "ABSENT", "EXCUSED"])
      .optional(),
    checkInTime: z.string().datetime().optional().or(z.literal("")).nullable(),
    checkOutTime: z.string().datetime().optional().or(z.literal("")).nullable(),
    notes: z
      .string()
      .max(500, "Notes cannot exceed 500 characters")
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => {
      if (data.checkInTime && data.checkOutTime) {
        return (
          new Date(data.checkOutTime).getTime() >=
          new Date(data.checkInTime).getTime()
        );
      }
      return true;
    },
    {
      message: "Check-out time cannot be earlier than check-in time",
      path: ["checkOutTime"],
    }
  );
