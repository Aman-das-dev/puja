"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Calendar,
  List,
  Search,
  PlusCircle,
  CalendarDays,
} from "lucide-react";
import type { SafeEvent } from "@/types";
import { EventCard } from "./EventCard";
import { EventCalendar } from "./EventCalendar";
import { EventDailySchedule } from "./EventDailySchedule";

interface EventsDashboardClientProps {
  initialEvents: SafeEvent[];
  workspaceSlug: string;
  isManager: boolean;
}

export function EventsDashboardClient({
  initialEvents,
  workspaceSlug,
  isManager,
}: EventsDashboardClientProps) {
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [festivalFilter, setFestivalFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [timeFilter, setTimeFilter] = useState<"ALL" | "UPCOMING" | "PAST">("ALL");

  // Format today's YYYY-MM-DD
  const todayStr = useMemo(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }, []);

  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(todayStr);

  // Filtered events
  const filteredEvents = useMemo(() => {
    const now = new Date();
    return initialEvents.filter((ev) => {
      // Search
      if (
        searchQuery &&
        !ev.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !ev.venueName.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }

      // Status
      if (statusFilter !== "ALL" && ev.status !== statusFilter) {
        return false;
      }

      // Festival
      if (festivalFilter !== "ALL" && ev.festivalType !== festivalFilter) {
        return false;
      }

      // Type
      if (typeFilter !== "ALL" && ev.eventType !== typeFilter) {
        return false;
      }

      // Time filter
      if (timeFilter === "UPCOMING") {
        return new Date(ev.endDate) >= now;
      } else if (timeFilter === "PAST") {
        return new Date(ev.endDate) < now;
      }

      return true;
    });
  }, [
    initialEvents,
    searchQuery,
    statusFilter,
    festivalFilter,
    typeFilter,
    timeFilter,
  ]);

  const upcomingCount = useMemo(() => {
    const now = new Date();
    return initialEvents.filter((e) => new Date(e.endDate) >= now).length;
  }, [initialEvents]);

  return (
    <div className="space-y-8">
      {/* Top Banner with Stats & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-black text-maroon-950 sm:text-3xl">
              Puja & Event Schedule
            </h1>
            <span className="rounded-full bg-gold-100 px-3 py-0.5 text-xs font-bold text-maroon-800">
              {initialEvents.length} {initialEvents.length === 1 ? "Event" : "Events"}
            </span>
          </div>
          <p className="mt-1 text-sm text-maroon-700">
            Coordinate ceremonies, shobha yatras, sandhya aartis, and community programs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Toggle */}
          <div className="inline-flex rounded-xl border border-gold-300 bg-white p-1 shadow-xs">
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                viewMode === "calendar"
                  ? "bg-maroon-900 text-gold-300 shadow-xs"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <Calendar size={14} />
              Calendar View
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                viewMode === "list"
                  ? "bg-maroon-900 text-gold-300 shadow-xs"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <List size={14} />
              List View
            </button>
          </div>

          {/* Create Event Action */}
          {isManager && (
            <Link
              href={`/workspaces/${workspaceSlug}/events/new`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-maroon-900 to-maroon-800 px-4 py-2 text-xs font-bold text-amber-100 shadow-sm transition-all hover:from-maroon-800 hover:to-maroon-700 hover:shadow-md"
            >
              <PlusCircle size={15} />
              New Ceremony
            </Link>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-gold-200/90 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by event or venue..."
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 py-2 pl-9 pr-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-maroon-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-xs text-stone-900 focus:border-maroon-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-maroon-600"
            >
              <option value="ALL">All Statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Drafts (Managers)</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          {/* Festival Filter */}
          <div>
            <select
              value={festivalFilter}
              onChange={(e) => setFestivalFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-xs text-stone-900 focus:border-maroon-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-maroon-600"
            >
              <option value="ALL">All Festivals</option>
              <option value="DURGA_PUJA">Durga Puja</option>
              <option value="SARASWATI_PUJA">Saraswati Puja</option>
              <option value="GANESH_PUJA">Ganesh Puja</option>
              <option value="KALI_PUJA">Kali Puja</option>
              <option value="LAKSHMI_PUJA">Lakshmi Puja</option>
              <option value="JAGANNATH_RATH_YATRA">Rath Yatra</option>
              <option value="DIWALI">Diwali</option>
              <option value="HOLI">Holi</option>
              <option value="CUSTOM">Custom Festivals</option>
            </select>
          </div>

          {/* Event Type Filter */}
          <div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-xs text-stone-900 focus:border-maroon-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-maroon-600"
            >
              <option value="ALL">All Event Types</option>
              <option value="PUJA_CEREMONY">Puja Ceremony</option>
              <option value="FESTIVAL">Festival</option>
              <option value="CULTURAL_PROGRAM">Cultural Program</option>
              <option value="PROCESSION">Procession</option>
              <option value="COMMUNITY_MEETING">Meeting</option>
              <option value="WORKSHOP">Workshop</option>
              <option value="ANNOUNCEMENT">Announcement</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          {/* Time Filter */}
          <div>
            <select
              value={timeFilter}
              onChange={(e) =>
                setTimeFilter(e.target.value as "ALL" | "UPCOMING" | "PAST")
              }
              className="w-full rounded-xl border border-stone-200 bg-stone-50/50 px-3 py-2 text-xs text-stone-900 focus:border-maroon-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-maroon-600"
            >
              <option value="ALL">All Timings</option>
              <option value="UPCOMING">Upcoming ({upcomingCount})</option>
              <option value="PAST">Past Ceremonies</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main View Area */}
      {viewMode === "calendar" ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          {/* Monthly Calendar View (2 cols on large screen) */}
          <div className="lg:col-span-2 space-y-4">
            <EventCalendar
              events={filteredEvents}
              workspaceSlug={workspaceSlug}
              selectedDate={selectedCalendarDate}
              onSelectDate={(d) => setSelectedCalendarDate(d)}
            />
          </div>

          {/* Daily Schedule for selected date (1 col) */}
          <div className="space-y-4">
            <EventDailySchedule
              selectedDateStr={selectedCalendarDate}
              events={initialEvents}
              workspaceSlug={workspaceSlug}
              isManager={isManager}
            />
          </div>
        </div>
      ) : (
        /* List View */
        <div>
          {filteredEvents.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-12 text-center shadow-xs">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gold-50 text-gold-600">
                <CalendarDays size={28} />
              </div>
              <h3 className="mt-4 text-base font-bold text-maroon-950">
                No events match your criteria
              </h3>
              <p className="mt-1 text-xs text-stone-500 max-w-md mx-auto">
                Try resetting your search query or filters, or create a new ceremony.
              </p>
              {isManager && (
                <div className="mt-6">
                  <Link
                    href={`/workspaces/${workspaceSlug}/events/new`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-4 py-2 text-xs font-bold text-amber-100 hover:bg-maroon-800"
                  >
                    <PlusCircle size={14} />
                    Create First Ceremony
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  workspaceSlug={workspaceSlug}
                  isManager={isManager}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
