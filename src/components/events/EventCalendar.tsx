"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
} from "lucide-react";
import type { SafeEvent } from "@/types";

interface EventCalendarProps {
  events: SafeEvent[];
  workspaceSlug: string;
  selectedDate: string; // YYYY-MM-DD
  onSelectDate: (dateStr: string) => void;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const DAYS_OF_WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Extracts YYYY-MM-DD in India/UTC time safely to avoid hydration mismatches
 */
function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function EventCalendar({
  events,
  workspaceSlug,
  selectedDate,
  onSelectDate,
}: EventCalendarProps) {
  // Calendar view month & year state
  const initialDate = useMemo(() => {
    if (selectedDate) {
      const parts = selectedDate.split("-");
      if (parts.length === 3) {
        return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      }
    }
    return new Date();
  }, [selectedDate]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  // Today key
  const todayKey = useMemo(() => toDateKey(new Date()), []);

  // Map events by date keys
  const eventsByDate = useMemo(() => {
    const map = new Map<string, SafeEvent[]>();
    for (const ev of events) {
      try {
        const start = new Date(ev.startDate);
        const end = new Date(ev.endDate);
        const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate());
        const endDate = new Date(end.getFullYear(), end.getMonth(), end.getDate());

        // Fill all days between start and end date (max 31 days guard)
        let count = 0;
        while (cur <= endDate && count < 35) {
          const key = toDateKey(cur);
          if (!map.has(key)) {
            map.set(key, []);
          }
          map.get(key)!.push(ev);
          cur.setDate(cur.getDate() + 1);
          count++;
        }
      } catch {
        // Skip invalid date
      }
    }
    return map;
  }, [events]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(toDateKey(now));
  };

  // Generate calendar grid
  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const days: {
      date: Date;
      dateKey: string;
      isCurrentMonth: boolean;
      isToday: boolean;
      isSelected: boolean;
      events: SafeEvent[];
    }[] = [];

    // Prev month padding
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, daysInPrevMonth - i);
      const key = toDateKey(d);
      days.push({
        date: d,
        dateKey: key,
        isCurrentMonth: false,
        isToday: key === todayKey,
        isSelected: key === selectedDate,
        events: eventsByDate.get(key) || [],
      });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      const key = toDateKey(d);
      days.push({
        date: d,
        dateKey: key,
        isCurrentMonth: true,
        isToday: key === todayKey,
        isSelected: key === selectedDate,
        events: eventsByDate.get(key) || [],
      });
    }

    // Next month padding to fill grid to multiple of 7
    const remaining = 7 - (days.length % 7);
    if (remaining < 7) {
      for (let day = 1; day <= remaining; day++) {
        const d = new Date(viewYear, viewMonth + 1, day);
        const key = toDateKey(d);
        days.push({
          date: d,
          dateKey: key,
          isCurrentMonth: false,
          isToday: key === todayKey,
          isSelected: key === selectedDate,
          events: eventsByDate.get(key) || [],
        });
      }
    }

    return days;
  }, [viewYear, viewMonth, todayKey, selectedDate, eventsByDate]);

  return (
    <div className="overflow-hidden rounded-2xl border border-gold-200/90 bg-white shadow-sm">
      {/* Calendar Header Navigation */}
      <div className="flex flex-wrap items-center justify-between border-b border-gold-100 bg-linear-to-r from-maroon-900 to-amber-950 px-6 py-4 text-white">
        <div className="flex items-center gap-2">
          <CalendarIcon className="text-gold-300" size={20} />
          <h2 className="text-base font-bold tracking-wide text-amber-50">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToday}
            className="rounded-lg border border-gold-500/40 bg-maroon-800/80 px-2.5 py-1 text-xs font-semibold text-gold-200 transition-colors hover:bg-maroon-700"
          >
            Today
          </button>
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous Month"
            className="rounded-lg border border-gold-500/30 p-1 text-amber-100 transition-colors hover:bg-maroon-800"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next Month"
            className="rounded-lg border border-gold-500/30 p-1 text-amber-100 transition-colors hover:bg-maroon-800"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 border-b border-stone-200 bg-amber-50/50 text-center text-[11px] font-bold uppercase tracking-wider text-maroon-900">
        {DAYS_OF_WEEK.map((day) => (
          <div key={day} className="py-2.5">
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 divide-x divide-y divide-stone-100">
        {calendarDays.map((cell) => {
          const hasEvents = cell.events.length > 0;
          return (
            <div
              key={cell.dateKey}
              onClick={() => onSelectDate(cell.dateKey)}
              className={`min-h-[105px] p-1.5 transition-colors cursor-pointer select-none ${
                cell.isCurrentMonth ? "bg-white" : "bg-stone-50/60 text-stone-400"
              } ${
                cell.isSelected
                  ? "ring-2 ring-inset ring-maroon-700 bg-gold-50/40"
                  : "hover:bg-amber-50/30"
              }`}
            >
              {/* Day header */}
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    cell.isToday
                      ? "bg-maroon-900 text-gold-300 font-bold shadow-xs"
                      : cell.isSelected
                      ? "bg-gold-200 text-maroon-950 font-bold"
                      : cell.isCurrentMonth
                      ? "text-stone-800"
                      : "text-stone-400"
                  }`}
                >
                  {cell.date.getDate()}
                </span>

                {hasEvents && (
                  <span className="rounded-full bg-gold-100 px-1.5 text-[10px] font-bold text-maroon-800">
                    {cell.events.length}
                  </span>
                )}
              </div>

              {/* Event Chips */}
              <div className="mt-1 space-y-1">
                {cell.events.slice(0, 2).map((ev) => (
                  <Link
                    key={ev.id}
                    href={`/workspaces/${workspaceSlug}/events/${ev.id}`}
                    onClick={(e) => e.stopPropagation()}
                    title={`${ev.title} (${ev.eventType})`}
                    className={`block truncate rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                      ev.status === "PUBLISHED"
                        ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200/60"
                        : ev.status === "CANCELLED"
                        ? "bg-rose-50 text-rose-700 line-through border border-rose-200/60"
                        : "bg-amber-50 text-amber-900 hover:bg-amber-100 border border-gold-200/60"
                    }`}
                  >
                    {ev.title}
                  </Link>
                ))}
                {cell.events.length > 2 && (
                  <p className="text-[10px] font-semibold text-maroon-700 pl-1">
                    +{cell.events.length - 2} more
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
