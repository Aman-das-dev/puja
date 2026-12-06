import React from "react";
import type {
  ShiftStatus,
  VolunteerApplicationStatus,
  AttendanceStatus,
} from "@/types";

export function ShiftStatusBadge({
  status,
  className = "",
}: {
  status: ShiftStatus;
  className?: string;
}) {
  const styles: Record<ShiftStatus, { label: string; classes: string }> = {
    OPEN: {
      label: "Open for Staffing",
      classes: "bg-emerald-50 text-emerald-800 border-emerald-300",
    },
    FILLED: {
      label: "Fully Staffed",
      classes: "bg-blue-50 text-blue-800 border-blue-300",
    },
    IN_PROGRESS: {
      label: "In Progress",
      classes: "bg-amber-50 text-amber-800 border-amber-300",
    },
    COMPLETED: {
      label: "Completed",
      classes: "bg-purple-50 text-purple-800 border-purple-300",
    },
    CANCELLED: {
      label: "Cancelled",
      classes: "bg-rose-50 text-rose-800 border-rose-300",
    },
  };

  const config = styles[status] || {
    label: status,
    classes: "bg-stone-50 text-stone-800 border-stone-300",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${config.classes} ${className}`}
    >
      {config.label}
    </span>
  );
}

export function ApplicationStatusBadge({
  status,
  className = "",
}: {
  status: VolunteerApplicationStatus;
  className?: string;
}) {
  const styles: Record<
    VolunteerApplicationStatus,
    { label: string; classes: string }
  > = {
    PENDING: {
      label: "Pending Review",
      classes: "bg-amber-50 text-amber-800 border-amber-300",
    },
    APPROVED: {
      label: "Approved",
      classes: "bg-emerald-50 text-emerald-800 border-emerald-300",
    },
    REJECTED: {
      label: "Rejected",
      classes: "bg-rose-50 text-rose-800 border-rose-300",
    },
    WITHDRAWN: {
      label: "Withdrawn",
      classes: "bg-stone-100 text-stone-700 border-stone-300",
    },
  };

  const config = styles[status] || {
    label: status,
    classes: "bg-stone-50 text-stone-800 border-stone-300",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${config.classes} ${className}`}
    >
      {config.label}
    </span>
  );
}

export function AttendanceStatusBadge({
  status,
  className = "",
}: {
  status: AttendanceStatus;
  className?: string;
}) {
  const styles: Record<AttendanceStatus, { label: string; classes: string }> = {
    NOT_MARKED: {
      label: "Not Marked",
      classes: "bg-stone-100 text-stone-700 border-stone-300",
    },
    PRESENT: {
      label: "Present",
      classes: "bg-emerald-50 text-emerald-800 border-emerald-300",
    },
    LATE: {
      label: "Late Arrival",
      classes: "bg-amber-50 text-amber-800 border-amber-300",
    },
    ABSENT: {
      label: "Absent",
      classes: "bg-rose-50 text-rose-800 border-rose-300",
    },
    EXCUSED: {
      label: "Excused",
      classes: "bg-blue-50 text-blue-800 border-blue-300",
    },
  };

  const config = styles[status] || {
    label: status,
    classes: "bg-stone-50 text-stone-800 border-stone-300",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${config.classes} ${className}`}
    >
      {config.label}
    </span>
  );
}
