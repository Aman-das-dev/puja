"use client";

import React from "react";
import Link from "next/link";
import {
  Clock,
  MapPin,
  ExternalLink,
  Edit3,
  Sparkles,
} from "lucide-react";
import type { SafeEvent } from "@/types";
import { EventStatusBadge } from "./EventStatusBadge";

interface EventCardProps {
  event: SafeEvent;
  workspaceSlug: string;
  isManager?: boolean;
}

const festivalDisplayNames: Record<string, string> = {
  DURGA_PUJA: "Durga Puja",
  SARASWATI_PUJA: "Saraswati Puja",
  GANESH_PUJA: "Ganesh Puja",
  KALI_PUJA: "Kali Puja",
  LAKSHMI_PUJA: "Lakshmi Puja",
  RATH_YATRA: "Rath Yatra",
  JAGANNATH_RATH_YATRA: "Jagannath Rath Yatra",
  DIWALI: "Diwali",
  HOLI: "Holi",
  CUSTOM: "Special Festival",
  OTHER: "Special Festival",
};

const eventTypeDisplayNames: Record<string, string> = {
  PUJA_CEREMONY: "Puja Ceremony",
  FESTIVAL: "Festival Gathering",
  CULTURAL_PROGRAM: "Cultural Program",
  PROCESSION: "Shobha Yatra / Procession",
  COMMUNITY_MEETING: "Community Meeting",
  WORKSHOP: "Workshop / Anjali",
  ANNOUNCEMENT: "Official Announcement",
  OTHER: "Event",
};

export function EventCard({ event, workspaceSlug, isManager }: EventCardProps) {
  const festivalLabel =
    event.customFestivalName ||
    festivalDisplayNames[event.festivalType] ||
    event.festivalType;

  const eventTypeLabel =
    eventTypeDisplayNames[event.eventType] || event.eventType;

  // Format dates deterministically
  const formatDateTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: event.timeZone || "Asia/Kolkata",
      });
    } catch {
      return dateStr;
    }
  };

  const isPubliclyViewable =
    event.visibility === "PUBLIC" &&
    (event.status === "PUBLISHED" ||
      event.status === "CANCELLED" ||
      event.status === "COMPLETED");

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-gold-200/80 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Card Header & Media */}
      <div>
        {event.coverImageUrl ? (
          <div className="relative h-44 w-full overflow-hidden bg-maroon-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={event.coverImageUrl}
              alt={event.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-maroon-950/80 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
              <span className="rounded-lg bg-maroon-900/90 px-2.5 py-1 text-xs font-semibold text-gold-300 backdrop-blur-sm">
                {festivalLabel}
              </span>
              <EventStatusBadge
                status={event.status}
                visibility={event.visibility}
              />
            </div>
          </div>
        ) : (
          <div className="relative flex h-28 w-full items-end justify-between bg-gradient-to-br from-maroon-900 via-maroon-800 to-amber-900 p-4 text-white">
            <div className="flex items-center gap-1.5">
              <Sparkles size={16} className="text-gold-300" />
              <span className="text-xs font-bold uppercase tracking-wider text-gold-200">
                {festivalLabel}
              </span>
            </div>
            <EventStatusBadge
              status={event.status}
              visibility={event.visibility}
            />
          </div>
        )}

        {/* Content Body */}
        <div className="p-5">
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-maroon-50 px-2 py-0.5 text-[11px] font-semibold text-maroon-800 border border-maroon-200/60">
              {eventTypeLabel}
            </span>
          </div>

          <h3 className="mt-2 text-base font-bold text-maroon-950 line-clamp-1 group-hover:text-maroon-800">
            <Link href={`/workspaces/${workspaceSlug}/events/${event.id}`}>
              {event.title}
            </Link>
          </h3>

          <p className="mt-1 text-xs text-stone-600 line-clamp-2">
            {event.description}
          </p>

          {/* Schedule & Venue Meta */}
          <div className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs text-stone-600">
            <div className="flex items-center gap-2">
              <Clock size={14} className="text-gold-600 shrink-0" />
              <span className="font-medium text-stone-800">
                {formatDateTime(event.startDate)}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <MapPin size={14} className="text-gold-600 shrink-0" />
              <span className="truncate" title={event.venueName}>
                {event.venueName}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Card Footer Actions */}
      <div className="flex items-center justify-between border-t border-stone-100 bg-stone-50/60 px-5 py-3">
        <Link
          href={`/workspaces/${workspaceSlug}/events/${event.id}`}
          className="text-xs font-bold text-maroon-800 hover:text-maroon-950"
        >
          View Details →
        </Link>

        <div className="flex items-center gap-2">
          {isPubliclyViewable && (
            <Link
              href={`/events/${event.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600 hover:text-stone-900"
              title="Open public devotee page"
            >
              Public Page
              <ExternalLink size={12} />
            </Link>
          )}

          {isManager && (
            <Link
              href={`/workspaces/${workspaceSlug}/events/${event.id}/edit`}
              className="inline-flex items-center gap-1 rounded-lg border border-gold-300 bg-white px-2.5 py-1 text-xs font-semibold text-maroon-800 shadow-xs hover:bg-gold-50"
            >
              <Edit3 size={12} />
              Edit
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
