import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import mongoose from "mongoose";
import { getCurrentUser } from "@/lib/auth/authorization";
import { requireCommitteeMembership } from "@/lib/auth/committee-auth";
import { connectToDatabase } from "@/lib/db";
import { Event } from "@/models/Event";
import { toSafeEvent } from "@/lib/event/event-sanitize";
import { EventStatusBadge } from "@/components/events/EventStatusBadge";
import { EventDetailActions } from "@/components/events/EventDetailActions";
import {
  ArrowLeft,
  Clock,
  MapPin,
  ExternalLink,
} from "lucide-react";

export const instant = false;

interface EventDetailPageProps {
  params: Promise<{ slug: string; eventId: string }>;
}

export default async function EventDetailPage({ params }: EventDetailPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { slug, eventId } = await params;

  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    notFound();
  }

  let authContext;
  try {
    authContext = await requireCommitteeMembership(slug);
  } catch {
    redirect("/workspaces");
  }

  const { committee, membership } = authContext;
  const isManager =
    membership.role === "COMMITTEE_ADMIN" || user.globalRole === "SUPER_ADMIN";

  await connectToDatabase();

  // Strict tenant isolation: must match both eventId and committeeId
  const event = await Event.findOne({
    _id: eventId,
    committeeId: committee._id,
  });

  if (!event) {
    notFound();
  }

  const safeEvent = toSafeEvent(event, {
    name: committee.name,
    slug: committee.slug,
  });

  const formatFullDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: safeEvent.timeZone || "Asia/Kolkata",
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href={`/workspaces/${committee.slug}/events`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
          >
            <ArrowLeft size={14} />
            Back to All Events
          </Link>

          <EventDetailActions
            event={safeEvent}
            workspaceSlug={committee.slug}
            isManager={isManager}
          />
        </div>

        {/* Hero Banner / Cover Media */}
        <div className="relative overflow-hidden rounded-3xl border border-gold-200 bg-linear-to-br from-maroon-950 via-maroon-900 to-amber-950 text-white shadow-lg">
          {safeEvent.coverImageUrl && (
            <div className="relative h-64 w-full sm:h-80">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={safeEvent.coverImageUrl}
                alt={safeEvent.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-maroon-950 via-maroon-950/60 to-transparent" />
            </div>
          )}

          <div className="relative p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-gold-400/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold-300 backdrop-blur-xs border border-gold-400/30">
                {safeEvent.customFestivalName ||
                  safeEvent.festivalType.replace(/_/g, " ")}
              </span>
              <span className="rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold text-amber-100 backdrop-blur-xs">
                {safeEvent.eventType.replace(/_/g, " ")}
              </span>
              <EventStatusBadge
                status={safeEvent.status}
                visibility={safeEvent.visibility}
              />
            </div>

            <h1 className="mt-4 text-2xl font-black text-amber-50 sm:text-4xl">
              {safeEvent.title}
            </h1>

            <p className="mt-2 text-xs font-semibold text-gold-200/90">
              Organized by {committee.name}
            </p>
          </div>
        </div>

        {/* Two-Column Details Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Main Content (2 Cols) */}
          <div className="space-y-6 lg:col-span-2">
            {/* Description */}
            <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-base font-bold text-maroon-950">
                About this Ceremony
              </h2>
              <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                {safeEvent.description}
              </div>
            </div>

            {/* Timings & Schedule */}
            <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-wider text-maroon-900">
                Ceremonial Schedule
              </h3>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-xl border border-stone-100 bg-stone-50/70 p-4">
                  <Clock className="text-gold-600 mt-0.5 shrink-0" size={18} />
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      Commences
                    </span>
                    <p className="mt-0.5 text-xs font-bold text-stone-900">
                      {formatFullDate(safeEvent.startDate)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-stone-100 bg-stone-50/70 p-4">
                  <Clock className="text-gold-600 mt-0.5 shrink-0" size={18} />
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      Concludes
                    </span>
                    <p className="mt-0.5 text-xs font-bold text-stone-900">
                      {formatFullDate(safeEvent.endDate)}
                    </p>
                  </div>
                </div>
              </div>

              <p className="mt-3 text-right text-[11px] text-stone-500">
                Configured Timezone: <span className="font-semibold">{safeEvent.timeZone}</span>
              </p>
            </div>
          </div>

          {/* Sidebar Metadata (1 Col) */}
          <div className="space-y-6">
            {/* Venue & Location Box */}
            <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm">
              <h3 className="text-sm font-bold uppercase tracking-wider text-maroon-900">
                Venue Location
              </h3>
              <div className="mt-4 space-y-3 text-xs text-stone-700">
                <div className="flex items-start gap-2.5">
                  <MapPin className="text-gold-600 mt-0.5 shrink-0" size={16} />
                  <div>
                    <p className="font-bold text-stone-900">{safeEvent.venueName}</p>
                    <p className="mt-1 text-stone-600 leading-relaxed">
                      {safeEvent.venueAddress}
                    </p>
                  </div>
                </div>

                {safeEvent.mapUrl && (
                  <div className="pt-2">
                    <a
                      href={safeEvent.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-maroon-800 hover:text-maroon-950 hover:underline"
                    >
                      <ExternalLink size={13} />
                      Open Google Maps
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Event Governance Meta */}
            <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-6 shadow-2xs text-xs text-stone-600 space-y-3">
              <h4 className="font-bold text-stone-900 uppercase tracking-wider text-[11px]">
                Event Record Info
              </h4>
              <div className="space-y-2 text-[11px]">
                <div className="flex justify-between border-b border-stone-200/60 pb-1.5">
                  <span className="text-stone-500">Slug:</span>
                  <span className="font-mono font-medium text-stone-800">
                    {safeEvent.slug}
                  </span>
                </div>
                <div className="flex justify-between border-b border-stone-200/60 pb-1.5">
                  <span className="text-stone-500">Visibility:</span>
                  <span className="font-semibold text-stone-800">
                    {safeEvent.visibility}
                  </span>
                </div>
                <div className="flex justify-between border-b border-stone-200/60 pb-1.5">
                  <span className="text-stone-500">Created:</span>
                  <span>{new Date(safeEvent.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Last Modified:</span>
                  <span>{new Date(safeEvent.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
