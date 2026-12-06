import React from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { ShiftStatusBadge } from "./VolunteerStatusBadge";
import type { SafeShift } from "@/types";

interface ShiftCardProps {
  shift: SafeShift;
  workspaceSlug: string;
  isCoordinator?: boolean;
  isAssignedToMe?: boolean;
}

export function ShiftCard({
  shift,
  workspaceSlug,
  isCoordinator = false,
  isAssignedToMe = false,
}: ShiftCardProps) {
  const startDate = new Date(shift.startDate);
  const endDate = new Date(shift.endDate);

  const formattedDate = startDate.toLocaleDateString("en-IN", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: shift.timeZone,
  });

  const formattedStartTime = startDate.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: shift.timeZone,
  });

  const formattedEndTime = endDate.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: shift.timeZone,
  });

  const percentFilled = Math.min(
    100,
    Math.round((shift.assignedCount / shift.requiredVolunteers) * 100)
  );

  return (
    <div className="flex flex-col justify-between rounded-xl border border-gold-200 bg-white p-5 shadow-sm transition-all hover:border-gold-400 hover:shadow-md">
      <div className="space-y-3">
        {/* Top Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-gold-100 px-2 py-0.5 text-xs font-semibold text-maroon-900 border border-gold-300">
            <Sparkles size={12} className="text-gold-700" />
            {shift.responsibility}
          </span>
          <div className="flex items-center gap-1.5">
            {isAssignedToMe && (
              <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-300">
                Assigned to You
              </span>
            )}
            <ShiftStatusBadge status={shift.status} />
          </div>
        </div>

        {/* Title */}
        <div>
          <h3 className="text-base font-bold text-maroon-950 line-clamp-1">
            {shift.title}
          </h3>
          {shift.eventTitle && (
            <p className="mt-0.5 text-xs font-medium text-maroon-700">
              Event: {shift.eventTitle}
            </p>
          )}
        </div>

        {/* Description */}
        <p className="text-xs text-stone-600 line-clamp-2">
          {shift.description}
        </p>

        {/* Details list */}
        <div className="space-y-1.5 pt-1 text-xs text-stone-600 border-t border-stone-100">
          <div className="flex items-center gap-2">
            <Calendar size={13} className="text-maroon-700 shrink-0" />
            <span>{formattedDate}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock size={13} className="text-maroon-700 shrink-0" />
            <span>
              {formattedStartTime} – {formattedEndTime} ({shift.timeZone})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin size={13} className="text-maroon-700 shrink-0" />
            <span className="truncate">{shift.venue}</span>
          </div>
        </div>

        {/* Capacity Bar */}
        <div className="space-y-1 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 font-medium text-stone-600">
              <Users size={12} className="text-maroon-800" />
              Staffing Capacity:
            </span>
            <span className="font-bold text-maroon-900">
              {shift.assignedCount} / {shift.requiredVolunteers} Volunteers
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden border border-stone-200">
            <div
              className={`h-full transition-all duration-300 ${
                shift.assignedCount >= shift.requiredVolunteers
                  ? "bg-blue-600"
                  : shift.assignedCount > 0
                  ? "bg-emerald-600"
                  : "bg-stone-300"
              }`}
              style={{ width: `${percentFilled}%` }}
            />
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-4 pt-3 border-t border-gold-100 flex items-center justify-end">
        <Link
          href={`/workspaces/${workspaceSlug}/volunteers/shifts/${shift.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-maroon-900 hover:text-maroon-700 transition-colors"
        >
          {isCoordinator ? "Manage Staffing & Attendance" : "View Shift Details"}
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
