import React from "react";
import type { EventStatus, EventVisibility } from "@/types";

interface EventStatusBadgeProps {
  status: EventStatus;
  visibility?: EventVisibility;
  className?: string;
}

export function EventStatusBadge({
  status,
  visibility,
  className = "",
}: EventStatusBadgeProps) {
  const statusStyles: Record<EventStatus, { label: string; classes: string }> = {
    DRAFT: {
      label: "Draft",
      classes: "bg-amber-50 text-amber-800 border-amber-300",
    },
    PUBLISHED: {
      label: "Published",
      classes: "bg-emerald-50 text-emerald-800 border-emerald-300",
    },
    CANCELLED: {
      label: "Cancelled",
      classes: "bg-rose-50 text-rose-800 border-rose-300",
    },
    COMPLETED: {
      label: "Completed",
      classes: "bg-purple-50 text-purple-800 border-purple-300",
    },
  };

  const statusConfig = statusStyles[status] || {
    label: status,
    classes: "bg-stone-50 text-stone-800 border-stone-300",
  };

  return (
    <div className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      <span
        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${statusConfig.classes}`}
      >
        {statusConfig.label}
      </span>
      {visibility === "COMMITTEE_ONLY" && (
        <span className="inline-flex items-center rounded-md border border-stone-300 bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-700">
          Members Only
        </span>
      )}
      {visibility === "PUBLIC" && (
        <span className="inline-flex items-center rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
          Public
        </span>
      )}
    </div>
  );
}
