"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import type { SafeEvent, EventType, FestivalType, EventVisibility, EventStatus } from "@/types";

interface EventFormProps {
  workspaceSlug: string;
  initialData?: SafeEvent;
  defaultDate?: string; // YYYY-MM-DD
}

const festivalOptions: { value: FestivalType; label: string }[] = [
  { value: "DURGA_PUJA", label: "Durga Puja" },
  { value: "SARASWATI_PUJA", label: "Saraswati Puja" },
  { value: "GANESH_PUJA", label: "Ganesh Puja" },
  { value: "KALI_PUJA", label: "Kali Puja" },
  { value: "LAKSHMI_PUJA", label: "Lakshmi Puja" },
  { value: "RATH_YATRA", label: "Rath Yatra" },
  { value: "JAGANNATH_RATH_YATRA", label: "Jagannath Rath Yatra" },
  { value: "DIWALI", label: "Diwali" },
  { value: "HOLI", label: "Holi" },
  { value: "CUSTOM", label: "Custom Festival..." },
  { value: "OTHER", label: "Other Special Ceremony..." },
];

const eventTypeOptions: { value: EventType; label: string }[] = [
  { value: "PUJA_CEREMONY", label: "Puja Ceremony / Anjali" },
  { value: "FESTIVAL", label: "Festival Celebration" },
  { value: "CULTURAL_PROGRAM", label: "Cultural Program & Sandhya Aarti" },
  { value: "PROCESSION", label: "Shobha Yatra / Procession / Visarjan" },
  { value: "COMMUNITY_MEETING", label: "Community Meeting" },
  { value: "WORKSHOP", label: "Workshop & Preparation" },
  { value: "ANNOUNCEMENT", label: "Official Announcement" },
  { value: "OTHER", label: "Other Event" },
];

function toLocalDatetimeInput(isoString?: string, defaultDay?: string): string {
  if (isoString) {
    try {
      const d = new Date(isoString);
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } catch {
      // fallback
    }
  }

  const base = defaultDay ? new Date(defaultDay + "T09:00:00") : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}T${pad(base.getHours())}:${pad(base.getMinutes())}`;
}

export function EventForm({
  workspaceSlug,
  initialData,
  defaultDate,
}: EventFormProps) {
  const router = useRouter();
  const isEditing = Boolean(initialData);

  const [title, setTitle] = useState(initialData?.title || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [eventType, setEventType] = useState<EventType>(
    initialData?.eventType || "PUJA_CEREMONY"
  );
  const [festivalType, setFestivalType] = useState<FestivalType>(
    initialData?.festivalType || "DURGA_PUJA"
  );
  const [customFestivalName, setCustomFestivalName] = useState(
    initialData?.customFestivalName || ""
  );

  const [startDate, setStartDate] = useState(() =>
    toLocalDatetimeInput(initialData?.startDate, defaultDate)
  );
  const [endDate, setEndDate] = useState(() => {
    if (initialData?.endDate) {
      return toLocalDatetimeInput(initialData.endDate);
    }
    if (defaultDate) {
      return toLocalDatetimeInput(undefined, defaultDate);
    }
    const d = new Date();
    d.setHours(d.getHours() + 3);
    return toLocalDatetimeInput(d.toISOString());
  });
  const [timeZone, setTimeZone] = useState(
    initialData?.timeZone || "Asia/Kolkata"
  );

  const [venueName, setVenueName] = useState(initialData?.venueName || "");
  const [venueAddress, setVenueAddress] = useState(
    initialData?.venueAddress || ""
  );
  const [mapUrl, setMapUrl] = useState(initialData?.mapUrl || "");
  const [coverImageUrl, setCoverImageUrl] = useState(
    initialData?.coverImageUrl || ""
  );

  const [visibility, setVisibility] = useState<EventVisibility>(
    initialData?.visibility || "PUBLIC"
  );
  const [status, setStatus] = useState<EventStatus>(
    initialData?.status || "DRAFT"
  );

  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setFormError(null);

    // Client-side quick checks
    const clientErrors: Record<string, string[]> = {};
    if (!title.trim() || title.trim().length < 2) {
      clientErrors.title = ["Title must be at least 2 characters"];
    }
    if (!description.trim() || description.trim().length < 5) {
      clientErrors.description = ["Description must be at least 5 characters"];
    }
    if (
      (festivalType === "CUSTOM" || festivalType === "OTHER") &&
      !customFestivalName.trim()
    ) {
      clientErrors.customFestivalName = [
        "Please provide the festival or ceremony name",
      ];
    }
    if (!startDate) {
      clientErrors.startDate = ["Start date and time is required"];
    }
    if (!endDate) {
      clientErrors.endDate = ["End date and time is required"];
    }
    if (startDate && endDate) {
      const startMs = new Date(startDate).getTime();
      const endMs = new Date(endDate).getTime();
      if (endMs < startMs) {
        clientErrors.endDate = [
          "End date and time cannot be earlier than start date and time",
        ];
      }
    }
    if (!venueName.trim() || venueName.trim().length < 2) {
      clientErrors.venueName = ["Venue name is required"];
    }
    if (!venueAddress.trim() || venueAddress.trim().length < 2) {
      clientErrors.venueAddress = ["Venue address is required"];
    }

    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError("Please fix the highlighted errors before submitting.");
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        eventType,
        festivalType,
        customFestivalName:
          festivalType === "CUSTOM" || festivalType === "OTHER"
            ? customFestivalName.trim()
            : undefined,
        startDate: new Date(startDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        timeZone,
        venueName: venueName.trim(),
        venueAddress: venueAddress.trim(),
        mapUrl: mapUrl.trim() || undefined,
        coverImageUrl: coverImageUrl.trim() || undefined,
        visibility,
        status,
      };

      const url = isEditing
        ? `/api/workspaces/${workspaceSlug}/events/${initialData?.id}`
        : `/api/workspaces/${workspaceSlug}/events`;

      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        if (json.errors) {
          setErrors(json.errors);
        }
        setFormError(json.message || "Failed to save event");
        setIsSubmitting(false);
        return;
      }

      // Success! Navigate to the event view
      const targetEventId = json.data?.event?.id || initialData?.id;
      if (targetEventId) {
        router.push(`/workspaces/${workspaceSlug}/events/${targetEventId}`);
      } else {
        router.push(`/workspaces/${workspaceSlug}/events`);
      }
      router.refresh();
    } catch (err) {
      setFormError((err as Error).message || "A network error occurred.");
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Form Error Banner */}
      {formError && (
        <div className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-rose-600" />
          <div>
            <p className="font-bold">Unable to proceed</p>
            <p className="mt-0.5 text-xs text-rose-800">{formError}</p>
          </div>
        </div>
      )}

      {/* Section 1: Event Identity & Festival */}
      <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm sm:p-8">
        <div className="border-b border-stone-100 pb-4">
          <h3 className="text-base font-bold text-maroon-950">
            Event & Festival Details
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Define the ceremonial title, type of gathering, and festival occasion.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Title */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Event Title <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Maha Ashtami Pushpanjali & Sandhi Puja"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-rose-600">{errors.title[0]}</p>
            )}
          </div>

          {/* Event Type */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Event Type <span className="text-rose-600">*</span>
            </label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as EventType)}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            >
              {eventTypeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.eventType && (
              <p className="mt-1 text-xs text-rose-600">{errors.eventType[0]}</p>
            )}
          </div>

          {/* Festival Type */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Festival Occasion <span className="text-rose-600">*</span>
            </label>
            <select
              value={festivalType}
              onChange={(e) => setFestivalType(e.target.value as FestivalType)}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            >
              {festivalOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {errors.festivalType && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.festivalType[0]}
              </p>
            )}
          </div>

          {/* Custom Festival Name if applicable */}
          {(festivalType === "CUSTOM" || festivalType === "OTHER") && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
                Custom Festival Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                value={customFestivalName}
                onChange={(e) => setCustomFestivalName(e.target.value)}
                placeholder="e.g. Navratri Dandiya Raas or Annual Mahotsav"
                className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
              />
              {errors.customFestivalName && (
                <p className="mt-1 text-xs text-rose-600">
                  {errors.customFestivalName[0]}
                </p>
              )}
            </div>
          )}

          {/* Description */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Ceremony Description <span className="text-rose-600">*</span>
            </label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the ceremony proceedings, timings, anjali batches, and special guidelines for devotees..."
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.description[0]}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Date, Time & Schedule */}
      <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm sm:p-8">
        <div className="border-b border-stone-100 pb-4">
          <h3 className="text-base font-bold text-maroon-950">
            Schedule & Time Zone
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Accurate timings ensure devotees and committee volunteers align seamlessly.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {/* Start Date & Time */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Start Date & Time <span className="text-rose-600">*</span>
            </label>
            <input
              type="datetime-local"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.startDate && (
              <p className="mt-1 text-xs text-rose-600">{errors.startDate[0]}</p>
            )}
          </div>

          {/* End Date & Time */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              End Date & Time <span className="text-rose-600">*</span>
            </label>
            <input
              type="datetime-local"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.endDate && (
              <p className="mt-1 text-xs text-rose-600">{errors.endDate[0]}</p>
            )}
          </div>

          {/* Time Zone */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Time Zone
            </label>
            <input
              type="text"
              value={timeZone}
              onChange={(e) => setTimeZone(e.target.value)}
              placeholder="Asia/Kolkata"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.timeZone && (
              <p className="mt-1 text-xs text-rose-600">{errors.timeZone[0]}</p>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Venue & Location */}
      <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm sm:p-8">
        <div className="border-b border-stone-100 pb-4">
          <h3 className="text-base font-bold text-maroon-950">
            Venue & Map Location
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Help visitors and members reach the pandal or hall easily.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Venue Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Venue Name <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              placeholder="e.g. Main Pandal Ground, Community Hall"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.venueName && (
              <p className="mt-1 text-xs text-rose-600">{errors.venueName[0]}</p>
            )}
          </div>

          {/* Map URL */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Google Maps URL (Optional)
            </label>
            <input
              type="url"
              value={mapUrl}
              onChange={(e) => setMapUrl(e.target.value)}
              placeholder="https://maps.google.com/..."
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.mapUrl && (
              <p className="mt-1 text-xs text-rose-600">{errors.mapUrl[0]}</p>
            )}
          </div>

          {/* Venue Address */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Full Address <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={venueAddress}
              onChange={(e) => setVenueAddress(e.target.value)}
              placeholder="e.g. 42 Park Circus, Near Lake Garden, Kolkata 700017"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.venueAddress && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.venueAddress[0]}
              </p>
            )}
          </div>

          {/* Cover Image URL */}
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Banner / Cover Image URL (Optional)
            </label>
            <input
              type="url"
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              placeholder="https://images.unsplash.com/... or public image link"
              className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            />
            {errors.coverImageUrl && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.coverImageUrl[0]}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Section 4: Publishing & Visibility */}
      <div className="rounded-2xl border border-gold-200/90 bg-white p-6 shadow-sm sm:p-8">
        <div className="border-b border-stone-100 pb-4">
          <h3 className="text-base font-bold text-maroon-950">
            Publishing Status & Visibility
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Control who can see this event and whether it is ready for public release.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {/* Visibility */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Audience Visibility <span className="text-rose-600">*</span>
            </label>
            <select
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as EventVisibility)
              }
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            >
              <option value="PUBLIC">
                Public (Visible to all devotees once published)
              </option>
              <option value="COMMITTEE_ONLY">
                Committee Only (Restricted to workspace members)
              </option>
            </select>
          </div>

          {/* Status */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-900">
              Lifecycle Status <span className="text-rose-600">*</span>
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as EventStatus)}
              className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-maroon-600 focus:outline-none focus:ring-1 focus:ring-maroon-600"
            >
              <option value="DRAFT">Draft (Work in progress, manager only)</option>
              <option value="PUBLISHED">Published (Active on calendar)</option>
              <option value="CANCELLED">Cancelled (Marked as cancelled)</option>
              <option value="COMPLETED">Completed (Archived ceremony)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-4">
        <Link
          href={`/workspaces/${workspaceSlug}/events`}
          className="rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50"
        >
          Cancel
        </Link>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-xl bg-linear-to-r from-maroon-900 to-maroon-800 px-6 py-2.5 text-sm font-bold text-amber-100 shadow-md transition-all hover:from-maroon-800 hover:to-maroon-700 disabled:opacity-50"
        >
          {isSubmitting ? (
            <>Saving...</>
          ) : (
            <>{isEditing ? "Update Ceremony" : "Create Ceremony"}</>
          )}
        </button>
      </div>
    </form>
  );
}
