"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { standardResponsibilities } from "@/lib/validation/volunteer";
import { AlertCircle, CheckCircle2, HeartHandshake } from "lucide-react";
import type { SafeEvent } from "@/types";

interface VolunteerApplicationFormProps {
  workspaceSlug: string;
  events?: SafeEvent[];
  initialEventId?: string;
}

export function VolunteerApplicationForm({
  workspaceSlug,
  events = [],
  initialEventId = "",
}: VolunteerApplicationFormProps) {
  const router = useRouter();

  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [skills, setSkills] = useState("");
  const [availabilityNotes, setAvailabilityNotes] = useState("");
  const [eventId, setEventId] = useState(initialEventId);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const toggleArea = (area: string) => {
    setSelectedAreas((prev) =>
      prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const errs: Record<string, string> = {};
    if (selectedAreas.length === 0) {
      errs.areasOfInterest = "Please select at least one area of interest";
    }
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch(
        `/api/workspaces/${workspaceSlug}/volunteer-applications`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            areasOfInterest: selectedAreas,
            skills: skills.trim() || undefined,
            availabilityNotes: availabilityNotes.trim() || undefined,
            eventId: eventId || undefined,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        setServerError(data.message || "Failed to submit volunteer application");
        return;
      }

      setSuccess(true);
      setTimeout(() => {
        router.push(`/workspaces/${workspaceSlug}/volunteers`);
        router.refresh();
      }, 1500);
    } catch {
      setServerError("An unexpected network error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-8 text-center space-y-3">
        <CheckCircle2 size={36} className="mx-auto text-emerald-600" />
        <h3 className="text-base font-bold text-emerald-950">
          Application Submitted Successfully!
        </h3>
        <p className="text-xs text-emerald-800 max-w-md mx-auto">
          Thank you for your willingness to serve. The committee volunteer coordinator will review your application soon. Redirecting to your volunteer dashboard...
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {serverError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          <AlertCircle size={16} className="shrink-0 text-rose-600" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Areas of Interest */}
      <div className="space-y-2">
        <label className="block text-xs font-bold text-maroon-900">
          Areas of Interest *
        </label>
        <p className="text-xs text-stone-500">
          Select all roles or departments you would like to assist with:
        </p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 pt-1">
          {standardResponsibilities.map((area) => {
            const isChecked = selectedAreas.includes(area);
            return (
              <label
                key={area}
                onClick={() => toggleArea(area)}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold cursor-pointer transition-all ${
                  isChecked
                    ? "border-maroon-700 bg-gold-50/80 text-maroon-950 shadow-sm"
                    : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => {}} // handled by parent onClick
                  className="rounded text-maroon-700 focus:ring-maroon-700"
                />
                <span>{area}</span>
              </label>
            );
          })}
        </div>
        {errors.areasOfInterest && (
          <p className="mt-1 text-xs text-rose-600">{errors.areasOfInterest}</p>
        )}
      </div>

      {/* Relevant Skills */}
      <div>
        <label className="block text-xs font-bold text-maroon-900">
          Relevant Skills or Experience (Optional)
        </label>
        <textarea
          rows={3}
          value={skills}
          onChange={(e) => setSkills(e.target.value)}
          placeholder="e.g. First aid certified, event photography, sound system setup, crowd queue management..."
          className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
        />
      </div>

      {/* Availability Notes */}
      <div>
        <label className="block text-xs font-bold text-maroon-900">
          Availability Notes (Optional)
        </label>
        <textarea
          rows={2}
          value={availabilityNotes}
          onChange={(e) => setAvailabilityNotes(e.target.value)}
          placeholder="e.g. Available every evening after 5 PM, full-day on Maha Ashtami and Dashami..."
          className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
        />
      </div>

      {/* Optional Ceremony Link */}
      {events.length > 0 && (
        <div>
          <label className="block text-xs font-bold text-maroon-900">
            Specific Festival Ceremony (Optional)
          </label>
          <select
            value={eventId}
            onChange={(e) => setEventId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          >
            <option value="">-- General committee volunteering across events --</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} ({ev.festivalType})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Submit Button */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-gold-200">
        <button
          type="button"
          onClick={() => router.back()}
          className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50 transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-5 py-2 text-xs font-bold text-amber-100 shadow transition-colors hover:bg-maroon-800 disabled:opacity-50"
        >
          <HeartHandshake size={14} />
          {submitting ? "Submitting..." : "Submit Volunteer Application"}
        </button>
      </div>
    </form>
  );
}
