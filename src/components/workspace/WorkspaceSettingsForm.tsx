"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, Loader2, Save } from "lucide-react";
import type { SafeCommittee, FestivalType } from "@/types";

const AVAILABLE_FESTIVALS: Array<{ id: FestivalType; label: string; icon: string }> = [
  { id: "DURGA_PUJA", label: "Durga Puja", icon: "🔱" },
  { id: "SARASWATI_PUJA", label: "Saraswati Puja", icon: "🪕" },
  { id: "GANESH_PUJA", label: "Ganesh Puja", icon: "🐘" },
  { id: "KALI_PUJA", label: "Kali Puja", icon: "⚡" },
  { id: "LAKSHMI_PUJA", label: "Lakshmi Puja", icon: "🪷" },
  { id: "RATH_YATRA", label: "Jagannath Rath Yatra", icon: "🚩" },
  { id: "DIWALI", label: "Diwali", icon: "🪔" },
  { id: "HOLI", label: "Holi", icon: "🎨" },
  { id: "CUSTOM", label: "Other / Custom Festival", icon: "✨" },
];

interface WorkspaceSettingsFormProps {
  committee: SafeCommittee;
}

export function WorkspaceSettingsForm({ committee }: WorkspaceSettingsFormProps) {
  const router = useRouter();

  const [description, setDescription] = useState(committee.description || "");
  const [city, setCity] = useState(committee.city);
  const [state, setState] = useState(committee.state);
  const [address, setAddress] = useState(committee.address || "");
  const [contactEmail, setContactEmail] = useState(committee.contactEmail || "");
  const [contactPhone, setContactPhone] = useState(committee.contactPhone || "");
  const [festivalTypes, setFestivalTypes] = useState<FestivalType[]>(committee.festivalTypes);
  const [customFestivalName, setCustomFestivalName] = useState(committee.customFestivalName || "");

  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const toggleFestival = (id: FestivalType) => {
    if (festivalTypes.includes(id)) {
      if (festivalTypes.length > 1) {
        setFestivalTypes(festivalTypes.filter((f) => f !== id));
      }
    } else {
      setFestivalTypes([...festivalTypes, id]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setSuccessMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/workspaces/${committee.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description,
          city,
          state,
          address: address || undefined,
          contactEmail: contactEmail || undefined,
          contactPhone: contactPhone || undefined,
          festivalTypes,
          customFestivalName: festivalTypes.includes("CUSTOM") ? customFestivalName : undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.message || "Failed to update workspace settings");
        setIsLoading(false);
        return;
      }

      setSuccessMessage("Committee settings updated successfully.");
      setIsLoading(false);
      router.refresh();
    } catch (err) {
      setErrorMessage((err as Error).message || "A network error occurred.");
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {successMessage && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" />
          <p>{successMessage}</p>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Non-editable system identifiers */}
      <div className="rounded-xl border border-gold-200 bg-gold-50/40 p-4 text-xs text-maroon-800">
        <p className="font-semibold text-maroon-950">Immutable Identifiers</p>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <span className="text-maroon-500">Workspace Slug:</span>{" "}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-maroon-900 border border-gold-200">
              {committee.slug}
            </code>
          </div>
          <div>
            <span className="text-maroon-500">Workspace Status:</span>{" "}
            <span className="font-semibold text-emerald-700">{committee.status}</span>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-maroon-600">
          Committee URL slugs and administrative creator ownership are non-transferable.
        </p>
      </div>

      {/* Festival Categories Selection */}
      <div>
        <label className="block text-sm font-semibold text-maroon-950">
          Festival Categories
        </label>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {AVAILABLE_FESTIVALS.map((fest) => {
            const isSelected = festivalTypes.includes(fest.id);
            return (
              <button
                key={fest.id}
                type="button"
                onClick={() => toggleFestival(fest.id)}
                className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-medium transition-all ${
                  isSelected
                    ? "border-maroon-700 bg-maroon-700 text-gold-200 shadow-sm"
                    : "border-gold-200 bg-white text-maroon-800 hover:border-gold-400 hover:bg-gold-50/50"
                }`}
              >
                <span className="text-base">{fest.icon}</span>
                <span className="truncate">{fest.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {festivalTypes.includes("CUSTOM") && (
        <div>
          <label htmlFor="custom-festival-name" className="block text-xs font-semibold text-maroon-950">
            Custom Festival Name
          </label>
          <input
            id="custom-festival-name"
            type="text"
            value={customFestivalName}
            onChange={(e) => setCustomFestivalName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500"
          />
        </div>
      )}

      {/* City & State */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-city" className="block text-sm font-semibold text-maroon-950">
            City / Town
          </label>
          <input
            id="edit-city"
            type="text"
            required
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500"
          />
        </div>

        <div>
          <label htmlFor="edit-state" className="block text-sm font-semibold text-maroon-950">
            State / Province
          </label>
          <input
            id="edit-state"
            type="text"
            required
            value={state}
            onChange={(e) => setState(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500"
          />
        </div>
      </div>

      {/* Address */}
      <div>
        <label htmlFor="edit-address" className="block text-sm font-semibold text-maroon-950">
          Venue / Pandal Address
        </label>
        <input
          id="edit-address"
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="mt-1 w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500"
        />
      </div>

      {/* Contact Info */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-email" className="block text-sm font-semibold text-maroon-950">
            Contact Email
          </label>
          <input
            id="edit-email"
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500"
          />
        </div>

        <div>
          <label htmlFor="edit-phone" className="block text-sm font-semibold text-maroon-950">
            Contact Helpline Phone
          </label>
          <input
            id="edit-phone"
            type="tel"
            value={contactPhone}
            onChange={(e) => setContactPhone(e.target.value)}
            className="mt-1 w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500"
          />
        </div>
      </div>

      {/* Description */}
      <div>
        <label htmlFor="edit-description" className="block text-sm font-semibold text-maroon-950">
          Committee Overview / Description
        </label>
        <textarea
          id="edit-description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 w-full rounded-xl border border-gold-200 bg-white p-3 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500"
        />
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={isLoading}
          className="flex items-center gap-2 rounded-xl bg-maroon-700 px-6 py-2.5 text-sm font-semibold text-gold-200 shadow-md transition-all hover:bg-maroon-800 disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving Settings...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Workspace Settings
            </>
          )}
        </button>
      </div>
    </form>
  );
}
