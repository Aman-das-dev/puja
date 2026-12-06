import type {
  SafeVolunteerApplication,
  SafeVolunteerAssignment,
  SafeShift,
  SafeShiftAssignment,
  SafeShiftAttendance,
} from "@/types";
import type { IVolunteerApplication } from "@/models/VolunteerApplication";
import type { IVolunteerAssignment } from "@/models/VolunteerAssignment";
import type { IShift } from "@/models/Shift";
import type { IShiftAssignment } from "@/models/ShiftAssignment";
import type { IShiftAttendance } from "@/models/ShiftAttendance";

export function toSafeVolunteerApplication(
  app: IVolunteerApplication,
  committeeName?: string,
  committeeSlug?: string,
  userName?: string,
  userEmail?: string,
  userPhone?: string,
  eventTitle?: string,
  reviewedByName?: string
): SafeVolunteerApplication {
  return {
    id: app._id.toString(),
    userId: app.userId.toString(),
    userName,
    userEmail,
    userPhone,
    committeeId: app.committeeId.toString(),
    committeeName,
    committeeSlug,
    eventId: app.eventId?.toString(),
    eventTitle,
    areasOfInterest: app.areasOfInterest || [],
    skills: app.skills,
    availabilityNotes: app.availabilityNotes,
    status: app.status,
    submittedAt: app.submittedAt?.toISOString() || app.createdAt.toISOString(),
    reviewedBy: app.reviewedBy?.toString(),
    reviewedByName,
    reviewedAt: app.reviewedAt ? app.reviewedAt.toISOString() : null,
    rejectionReason: app.rejectionReason,
    createdAt: app.createdAt.toISOString(),
    updatedAt: app.updatedAt.toISOString(),
  };
}

export function toSafeVolunteerAssignment(
  assignment: IVolunteerAssignment,
  committeeName?: string,
  committeeSlug?: string,
  userName?: string,
  userEmail?: string,
  userPhone?: string,
  eventTitle?: string,
  assignedByName?: string
): SafeVolunteerAssignment {
  return {
    id: assignment._id.toString(),
    userId: assignment.userId.toString(),
    userName,
    userEmail,
    userPhone,
    committeeId: assignment.committeeId.toString(),
    committeeName,
    committeeSlug,
    eventId: assignment.eventId?.toString(),
    eventTitle,
    assignedResponsibility: assignment.assignedResponsibility,
    notes: assignment.notes,
    status: assignment.status,
    assignedAt: assignment.assignedAt.toISOString(),
    assignedBy: assignment.assignedBy.toString(),
    assignedByName,
    endDate: assignment.endDate ? assignment.endDate.toISOString() : null,
    createdAt: assignment.createdAt.toISOString(),
    updatedAt: assignment.updatedAt.toISOString(),
  };
}

export function toSafeShift(
  shift: IShift,
  committeeName?: string,
  committeeSlug?: string,
  eventTitle?: string,
  createdByName?: string,
  assignments?: SafeShiftAssignment[]
): SafeShift {
  const assignedIds = (shift.assignedVolunteerIds || []).map((id) =>
    id.toString()
  );

  return {
    id: shift._id.toString(),
    committeeId: shift.committeeId.toString(),
    committeeName,
    committeeSlug,
    eventId: shift.eventId?.toString(),
    eventTitle,
    title: shift.title,
    responsibility: shift.responsibility,
    description: shift.description,
    startDate: shift.startDate.toISOString(),
    endDate: shift.endDate.toISOString(),
    timeZone: shift.timeZone,
    venue: shift.venue,
    requiredVolunteers: shift.requiredVolunteers,
    assignedVolunteerIds: assignedIds,
    assignedCount: assignedIds.length,
    status: shift.status,
    createdBy: shift.createdBy.toString(),
    createdByName,
    updatedBy: shift.updatedBy?.toString(),
    assignments,
    createdAt: shift.createdAt.toISOString(),
    updatedAt: shift.updatedAt.toISOString(),
  };
}

export function toSafeShiftAssignment(
  assignment: IShiftAssignment,
  shiftTitle?: string,
  volunteerName?: string,
  volunteerEmail?: string,
  volunteerPhone?: string,
  assignedByName?: string
): SafeShiftAssignment {
  return {
    id: assignment._id.toString(),
    shiftId: assignment.shiftId.toString(),
    shiftTitle,
    committeeId: assignment.committeeId.toString(),
    volunteerId: assignment.volunteerId.toString(),
    volunteerName,
    volunteerEmail,
    volunteerPhone,
    status: assignment.status,
    assignedBy: assignment.assignedBy.toString(),
    assignedByName,
    assignedAt: assignment.assignedAt.toISOString(),
    createdAt: assignment.createdAt.toISOString(),
    updatedAt: assignment.updatedAt.toISOString(),
  };
}

export function toSafeShiftAttendance(
  attendance: IShiftAttendance,
  shiftTitle?: string,
  volunteerName?: string,
  recordedByName?: string
): SafeShiftAttendance {
  return {
    id: attendance._id.toString(),
    shiftId: attendance.shiftId.toString(),
    shiftTitle,
    committeeId: attendance.committeeId.toString(),
    volunteerId: attendance.volunteerId.toString(),
    volunteerName,
    attendanceStatus: attendance.attendanceStatus,
    checkInTime: attendance.checkInTime ? attendance.checkInTime.toISOString() : null,
    checkOutTime: attendance.checkOutTime ? attendance.checkOutTime.toISOString() : null,
    recordedBy: attendance.recordedBy.toString(),
    recordedByName,
    notes: attendance.notes,
    createdAt: attendance.createdAt.toISOString(),
    updatedAt: attendance.updatedAt.toISOString(),
  };
}
