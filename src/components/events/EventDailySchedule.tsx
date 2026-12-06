"use client";

import React from "react";
import Link from "next/link";
import { Clock, MapPin, Sparkles, PlusCircle } from "lucide-react";
import type { SafeEvent } from "@/types";
import { EventStatusBadge } from "./EventStatusBadge";

interface EventDailyScheduleProps {
  selectedDateStr: string; // YYYY-MM-DD
  events: SafeEvent[];
  workspaceSlug: string;
  isManager?: boolean;
}

export function EventDailySchedule({
  selectedDateStr,
  events,
  workspaceSlug,
  isManager,
}: EventDailyScheduleProps) {
  // Format readable heading
  const readableHeading = React.useMemo(() => {
    if (!selectedDateStr) return "Today's Schedule";
    const parts = selectedDateStr.split("-");
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      return d.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    return selectedDateStr;
  }, [selectedDateStr]);

  // Filter events occurring on selected date
  const dayEvents = React.useMemo(() => {
    if (!selectedDateStr) return [];
    return events.filter((ev) => {
      try {
        const start = new Date(ev.startDate);
        const end = new Date(ev.endDate);
        const [y, m, d] = selectedDateStr.split("-").map(Number);
        const targetStart = new Date(y, m - 1, d, 0, 0, 0);
        const targetEnd = new Date(y, m - 1, d, 23, 59, 59);

        return start <= targetEnd && end >= targetStart;
      } catch {
        return false;
      }
    });
  }, [events, selectedDateStr]);

  const formatTime = (isoString: string, timeZone: string) => {
    try {
      return new Date(isoString).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: timeZone || "Asia/Kolkata",
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-gold-700">
            Daily Ceremonial Schedule
          </span>
          <h3 className="text-lg font-bold text-maroon-950">{readableHeading}</h3>
        </div>

        {isManager && (
          <Link
            href={`/workspaces/${workspaceSlug}/events/new?date=${selectedDateStr}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-3 py-1.5 text-xs font-semibold text-amber-100 shadow-xs hover:bg-maroon-800"
          >
            <PlusCircle size={14} />
            Schedule Ceremony
          </Link>
        )}
      </div>

      {dayEvents.length === 0 ? (
        <div className="py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gold-50 text-gold-600">
            <Sparkles size={24} />
          </div>
          <p className="mt-3 text-sm font-semibold text-stone-700">
            No ceremonies scheduled for this date
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Select another date on the calendar or click &quot;Schedule Ceremony&quot; to add one.
          </p>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-stone-100">
          {dayEvents.map((ev) => (
            <div
              key={ev.id}
              className="group flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-maroon-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-maroon-800 border border-maroon-200">
                    {ev.eventType.replace(/_/g, " ")}
                  </span>
                  <EventStatusBadge
                    status={ev.status}
                    visibility={ev.visibility}
                  />
                </div>

                <h4 className="text-base font-bold text-maroon-950 group-hover:text-maroon-800">
                  <Link href={`/workspaces/${workspaceSlug}/events/${ev.id}`}>
                    {ev.title}
                  </Link>
                </h4>

                <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600">
                  <div className="flex items-center gap-1.5">
                    <Clock size={14} className="text-gold-600" />
                    <span>
                      {formatTime(ev.startDate, ev.timeZone)} –{" "}
                      {formatTime(ev.endDate, ev.timeZone)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-gold-600" />
                    <span>{ev.venueName}</span>
                  </div>
                </div>
              </div>

              <div className="mt-2 shrink-0 sm:mt-0">
                <Link
                  href={`/workspaces/${workspaceSlug}/events/${ev.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-gold-300 bg-amber-50/60 px-3 py-1.5 text-xs font-semibold text-maroon-900 transition-colors hover:bg-gold-100"
                >
                  View Details →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
