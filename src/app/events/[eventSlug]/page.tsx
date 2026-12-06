import { notFound } from "next/navigation";
import Link from "next/link";
import { connectToDatabase } from "@/lib/db";
import { Event } from "@/models/Event";
import { Committee } from "@/models/Committee";
import { toPublicEvent } from "@/lib/event/event-sanitize";
import {
  Clock,
  MapPin,
  ExternalLink,
  Building2,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import type { Metadata } from "next";

export const instant = false;

interface PublicEventPageProps {
  params: Promise<{ eventSlug: string }>;
}

export async function generateMetadata({
  params,
}: PublicEventPageProps): Promise<Metadata> {
  const { eventSlug } = await params;
  await connectToDatabase();

  const event = await Event.findOne({
    slug: eventSlug.toLowerCase().trim(),
    visibility: "PUBLIC",
    status: { $in: ["PUBLISHED", "CANCELLED", "COMPLETED"] },
  });

  if (!event) {
    return {
      title: "Event Not Found | PujaSphere",
    };
  }

  return {
    title: `${event.title} | PujaSphere`,
    description: event.description.substring(0, 160),
  };
}

export default async function PublicEventPage({ params }: PublicEventPageProps) {
  const { eventSlug } = await params;

  if (!eventSlug) {
    notFound();
  }

  await connectToDatabase();

  // Strictly public, non-draft events
  const event = await Event.findOne({
    slug: eventSlug.toLowerCase().trim(),
    visibility: "PUBLIC",
    status: { $in: ["PUBLISHED", "CANCELLED", "COMPLETED"] },
  });

  if (!event) {
    notFound();
  }

  const committee = await Committee.findOne({
    _id: event.committeeId,
    status: "ACTIVE",
  });

  if (!committee) {
    notFound();
  }

  const publicEvent = toPublicEvent(event, {
    name: committee.name,
    slug: committee.slug,
  });

  const formatPublicDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: publicEvent.timeZone || "Asia/Kolkata",
      });
    } catch {
      return isoStr;
    }
  };

  const isCancelled = publicEvent.status === "CANCELLED";
  const isCompleted = publicEvent.status === "COMPLETED";

  return (
    <div className="min-h-screen bg-stone-50/50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Back Link */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
        >
          <ArrowLeft size={14} />
          Explore PujaSphere
        </Link>

        {/* Cancellation Notice Banner */}
        {isCancelled && (
          <div className="flex items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-rose-900 shadow-xs">
            <AlertTriangle size={20} className="shrink-0 text-rose-600" />
            <div>
              <p className="text-sm font-bold">This Ceremony Has Been Cancelled</p>
              <p className="mt-0.5 text-xs text-rose-800">
                The organizing committee has cancelled this event. Please check with the committee for rescheduled timings.
              </p>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <div className="overflow-hidden rounded-3xl border border-gold-200 bg-linear-to-br from-maroon-950 via-maroon-900 to-amber-950 text-white shadow-xl">
          {publicEvent.coverImageUrl && (
            <div className="relative h-64 w-full sm:h-96">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={publicEvent.coverImageUrl}
                alt={publicEvent.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-maroon-950 via-maroon-950/60 to-transparent" />
            </div>
          )}

          <div className="relative p-6 sm:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-gold-400/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold-300 backdrop-blur-xs border border-gold-400/30">
                {publicEvent.customFestivalName ||
                  publicEvent.festivalType.replace(/_/g, " ")}
              </span>
              <span className="rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold text-amber-100 backdrop-blur-xs">
                {publicEvent.eventType.replace(/_/g, " ")}
              </span>
              {isCancelled && (
                <span className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                  Cancelled
                </span>
              )}
              {isCompleted && (
                <span className="rounded-lg bg-purple-600 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                  Completed
                </span>
              )}
            </div>

            <h1 className="mt-4 text-2xl font-black text-amber-50 sm:text-4xl">
              {publicEvent.title}
            </h1>

            <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-gold-200">
              <Building2 size={16} />
              <span>Organized by {publicEvent.committeeName}</span>
            </div>
          </div>
        </div>

        {/* Schedule & Venue Grid */}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Timings */}
          <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
              <Clock className="text-gold-600" size={18} />
              <h3 className="text-sm font-bold text-maroon-950">
                Ceremony Timings
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-stone-500 font-semibold uppercase tracking-wider text-[10px]">
                  Starts
                </span>
                <p className="mt-0.5 font-bold text-stone-900 text-sm">
                  {formatPublicDate(publicEvent.startDate)}
                </p>
              </div>

              <div>
                <span className="text-stone-500 font-semibold uppercase tracking-wider text-[10px]">
                  Concludes
                </span>
                <p className="mt-0.5 font-bold text-stone-900 text-sm">
                  {formatPublicDate(publicEvent.endDate)}
                </p>
              </div>

              <p className="text-[11px] text-stone-500 pt-2 border-t border-stone-100">
                Time Zone: <span className="font-semibold">{publicEvent.timeZone}</span>
              </p>
            </div>
          </div>

          {/* Venue & Location */}
          <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
              <MapPin className="text-gold-600" size={18} />
              <h3 className="text-sm font-bold text-maroon-950">
                Pandal & Venue
              </h3>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <p className="font-bold text-stone-900 text-sm">
                  {publicEvent.venueName}
                </p>
                <p className="mt-1 text-stone-600 leading-relaxed">
                  {publicEvent.venueAddress}
                </p>
              </div>

              {publicEvent.mapUrl && (
                <div className="pt-2">
                  <a
                    href={publicEvent.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-gold-50/60 px-3 py-1.5 text-xs font-bold text-maroon-900 transition-colors hover:bg-gold-100"
                  >
                    <ExternalLink size={13} />
                    View on Google Maps
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Description & Guidelines */}
        <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-base font-bold text-maroon-950">
            About the Program
          </h2>
          <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-stone-700">
            {publicEvent.description}
          </div>
        </div>

        {/* Host Committee Banner */}
        <div className="rounded-2xl border border-gold-200 bg-linear-to-r from-amber-50 to-gold-50/50 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-maroon-700">
              Host Community Workspace
            </span>
            <h3 className="text-base font-bold text-maroon-950">
              {publicEvent.committeeName}
            </h3>
            <p className="mt-0.5 text-xs text-stone-600">
              Serving devotees through PujaSphere Universal Festival Platform.
            </p>
          </div>

          <Link
            href={`/workspaces/${publicEvent.committeeSlug}/apply`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-4 py-2 text-xs font-bold text-amber-100 shadow-xs hover:bg-maroon-800 shrink-0"
          >
            Apply for Committee Membership
          </Link>
        </div>
      </div>
    </div>
  );
}
