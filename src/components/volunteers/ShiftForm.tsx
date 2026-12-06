"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { standardResponsibilities } from "@/lib/validation/volunteer";
import { AlertCircle, Calendar, Clock, MapPin, Users, Sparkles } from "lucide-react";
import type { SafeEvent, SafeShift } from "@/types";

interface ShiftFormProps {
  workspaceSlug: string;
  events?: SafeEvent[];
  initialData?: SafeShift;
  isEditing?: boolean;
}

export function ShiftForm({
  workspaceSlug,
  events = [],
  initialData,
  isEditing = false,
}: ShiftFormProps) {
  const router = useRouter();

  // Helper to format ISO date to datetime-local format (YYYY-MM-DDTHH:mm)
  const toLocalInput = (isoString?: string) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (n: number) => n.toString().padStart(2, "0");
    const yyyy = date.getFullYear();
    const MM = pad(date.getMonth() + 1);
    const dd = pad(date.getDate());
    const hh = pad(date.getHours());
    const mm = pad(date.getMinutes());
    return `${yyyy}-${MM}-${dd}T${hh}:${mm}`;
  };

  const [formData, setFormData] = useState({
    title: initialData?.title || "",
    responsibility: initialData?.responsibility || standardResponsibilities[0],
    description: initialData?.description || "",
    startDate: toLocalInput(initialData?.startDate),
    endDate: toLocalInput(initialData?.endDate),
    timeZone: initialData?.timeZone || "Asia/Kolkata",
    venue: initialData?.venue || "",
    requiredVolunteers: initialData?.requiredVolunteers?.toString() || "3",
    eventId: initialData?.eventId || "",
    status: initialData?.status || "OPEN",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.title.trim() || formData.title.trim().length < 2) {
      errs.title = "Shift title must be at least 2 characters";
    }
    if (!formData.responsibility.trim()) {
      errs.responsibility = "Responsibility department is required";
    }
    if (!formData.description.trim() || formData.description.trim().length < 5) {
      errs.description = "Description must be at least 5 characters";
    }
    if (!formData.startDate) {
      errs.startDate = "Start date and time is required";
    }
    if (!formData.endDate) {
      errs.endDate = "End date and time is required";
    }
    if (formData.startDate && formData.endDate) {
      const start = new Date(formData.startDate).getTime();
      const end = new Date(formData.endDate).getTime();
      if (end <= start) {
        errs.endDate = "End time must be strictly after the start time";
      }
    }
    if (!formData.venue.trim()) {
      errs.venue = "Venue or location is required";
    }
    const count = parseInt(formData.requiredVolunteers, 10);
    if (Number.isNaN(count) || count < 1) {
      errs.requiredVolunteers = "At least 1 volunteer is required";
    }
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);

    const clientErrors = validate();
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }
    setErrors({});
    setSubmitting(true);

    try {
      const payload: Record<string, unknown> = {
        title: formData.title.trim(),
        responsibility: formData.responsibility.trim(),
        description: formData.description.trim(),
        startDate: new Date(formData.startDate).toISOString(),
        endDate: new Date(formData.endDate).toISOString(),
        timeZone: formData.timeZone,
        venue: formData.venue.trim(),
        requiredVolunteers: parseInt(formData.requiredVolunteers, 10),
        eventId: formData.eventId || undefined,
      };

      if (isEditing) {
        payload.status = formData.status;
      }

      const url = isEditing
        ? `/api/workspaces/${workspaceSlug}/shifts/${initialData?.id}`
        : `/api/workspaces/${workspaceSlug}/shifts`;
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        if (data.errors) {
          const fieldErrs: Record<string, string> = {};
          for (const [k, v] of Object.entries(data.errors)) {
            fieldErrs[k] = Array.isArray(v) ? (v as string[])[0] : String(v);
          }
          setErrors(fieldErrs);
        }
        setServerError(data.message || "Failed to save shift");
        return;
      }

      router.push(`/workspaces/${workspaceSlug}/volunteers`);
      router.refresh();
    } catch {
      setServerError("An unexpected network error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {serverError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs font-medium text-rose-800">
          <AlertCircle size={16} className="shrink-0 text-rose-600" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Title & Responsibility */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold text-maroon-900">
            Shift Title *
          </label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            placeholder="e.g. Maha Ashtami Evening Crowd Coordination"
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          />
          {errors.title && (
            <p className="mt-1 text-xs text-rose-600">{errors.title}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-maroon-900">
            Responsibility / Department *
          </label>
          <select
            value={formData.responsibility}
            onChange={(e) =>
              setFormData({ ...formData, responsibility: e.target.value })
            }
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          >
            {standardResponsibilities.map((resp) => (
              <option key={resp} value={resp}>
                {resp}
              </option>
            ))}
          </select>
          {errors.responsibility && (
            <p className="mt-1 text-xs text-rose-600">{errors.responsibility}</p>
          )}
        </div>
      </div>

      {/* Description */}
      <div>
        <label className="block text-xs font-bold text-maroon-900">
          Shift Description & Instructions *
        </label>
        <textarea
          rows={3}
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          placeholder="Brief explanation of duties, check-in point, and what volunteers should carry..."
          className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
        />
        {errors.description && (
          <p className="mt-1 text-xs text-rose-600">{errors.description}</p>
        )}
      </div>

      {/* Dates & Timezone */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-bold text-maroon-900">
            Start Date & Time *
          </label>
          <input
            type="datetime-local"
            value={formData.startDate}
            onChange={(e) =>
              setFormData({ ...formData, startDate: e.target.value })
            }
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          />
          {errors.startDate && (
            <p className="mt-1 text-xs text-rose-600">{errors.startDate}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-maroon-900">
            End Date & Time *
          </label>
          <input
            type="datetime-local"
            value={formData.endDate}
            onChange={(e) =>
              setFormData({ ...formData, endDate: e.target.value })
            }
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          />
          {errors.endDate && (
            <p className="mt-1 text-xs text-rose-600">{errors.endDate}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-maroon-900">
            Time Zone
          </label>
          <input
            type="text"
            value={formData.timeZone}
            onChange={(e) =>
              setFormData({ ...formData, timeZone: e.target.value })
            }
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          />
        </div>
      </div>

      {/* Venue & Capacity */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-maroon-900">
            Venue / On-Site Location *
          </label>
          <input
            type="text"
            value={formData.venue}
            onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
            placeholder="e.g. Main Gate Entrance & Pandal Corridor"
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          />
          {errors.venue && (
            <p className="mt-1 text-xs text-rose-600">{errors.venue}</p>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-maroon-900">
            Required Volunteers *
          </label>
          <input
            type="number"
            min="1"
            max="500"
            value={formData.requiredVolunteers}
            onChange={(e) =>
              setFormData({ ...formData, requiredVolunteers: e.target.value })
            }
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          />
          {errors.requiredVolunteers && (
            <p className="mt-1 text-xs text-rose-600">
              {errors.requiredVolunteers}
            </p>
          )}
        </div>
      </div>

      {/* Associated Event & Editing Status */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-bold text-maroon-900">
            Associated Ceremony / Event (Optional)
          </label>
          <select
            value={formData.eventId}
            onChange={(e) =>
              setFormData({ ...formData, eventId: e.target.value })
            }
            className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
          >
            <option value="">-- No associated ceremony --</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} ({ev.festivalType})
              </option>
            ))}
          </select>
        </div>

        {isEditing && (
          <div>
            <label className="block text-xs font-bold text-maroon-900">
              Shift Status
            </label>
            <select
              value={formData.status}
              onChange={(e) =>
                setFormData({ ...formData, status: e.target.value as any })
              }
              className="mt-1.5 w-full rounded-xl border border-gold-300 bg-white px-3.5 py-2 text-sm text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
            >
              <option value="OPEN">OPEN (Open for Staffing)</option>
              <option value="FILLED">FILLED (Full Capacity)</option>
              <option value="IN_PROGRESS">IN_PROGRESS (Currently Active)</option>
              <option value="COMPLETED">COMPLETED (Ended)</option>
              <option value="CANCELLED">CANCELLED (Cancelled)</option>
            </select>
          </div>
        )}
      </div>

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
          className="rounded-xl bg-maroon-900 px-5 py-2 text-xs font-bold text-amber-100 shadow transition-colors hover:bg-maroon-800 disabled:opacity-50"
        >
          {submitting
            ? "Saving Shift..."
            : isEditing
            ? "Update Shift"
            : "Schedule Shift"}
        </button>
      </div>
    </form>
  );
}
