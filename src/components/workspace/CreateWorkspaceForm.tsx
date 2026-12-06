"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Building2, MapPin, Mail, Phone, AlertCircle, Loader2 } from "lucide-react";
import type { FestivalType } from "@/types";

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

export function CreateWorkspaceForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [festivalTypes, setFestivalTypes] = useState<FestivalType[]>(["DURGA_PUJA"]);
  const [customFestivalName, setCustomFestivalName] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [country] = useState("India");
  const [address, setAddress] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const toggleFestival = (id: FestivalType) => {
    if (festivalTypes.includes(id)) {
      if (festivalTypes.length > 1) {
        setFestivalTypes(festivalTypes.filter((f) => f !== id));
      }
    } else {
      setFestivalTypes([...festivalTypes, id]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          festivalTypes,
          customFestivalName: festivalTypes.includes("CUSTOM") ? customFestivalName : undefined,
          city,
          state,
          country,
          address: address || undefined,
          contactEmail: contactEmail || undefined,
          contactPhone: contactPhone || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        if (data.errors) {
          setFieldErrors(data.errors);
        }
        setErrorMessage(data.message || "Failed to create committee workspace");
        setIsLoading(false);
        return;
      }

      // Navigate directly to the new committee workspace overview
      const slug = data.data.workspace.committee.slug;
      router.push(`/workspaces/${slug}`);
    } catch (err) {
      setErrorMessage((err as Error).message || "A network error occurred.");
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
          <p>{errorMessage}</p>
        </div>
      )}

      {/* Committee Name */}
      <div>
        <label htmlFor="committee-name" className="block text-sm font-semibold text-maroon-950">
          Committee Name <span className="text-red-500">*</span>
        </label>
        <p className="mt-0.5 text-xs text-maroon-600">
          The public name of your Puja Committee or festival organization.
        </p>
        <div className="relative mt-1.5">
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-maroon-400">
            <Building2 className="h-4 w-4" aria-hidden="true" />
          </span>
          <input
            id="committee-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Cuttack Durga Puja Sarbajanin Samiti"
            className="w-full rounded-xl border border-gold-200 bg-white py-2.5 pr-3 pl-10 text-sm text-maroon-950 transition-colors focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20"
          />
        </div>
        {fieldErrors.name && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.name[0]}</p>
        )}
      </div>

      {/* Festival Categories Selection */}
      <div>
        <label className="block text-sm font-semibold text-maroon-950">
          Festival Categories <span className="text-red-500">*</span>
        </label>
        <p className="mt-0.5 text-xs text-maroon-600">
          Select all religious festivals organized by this committee.
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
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
        {fieldErrors.festivalTypes && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.festivalTypes[0]}</p>
        )}
      </div>

      {/* Custom Festival Name if selected */}
      {festivalTypes.includes("CUSTOM") && (
        <div className="rounded-xl border border-gold-200 bg-gold-50/50 p-4">
          <label htmlFor="custom-festival-name" className="block text-xs font-semibold text-maroon-950">
            Specify Custom Festival Name <span className="text-red-500">*</span>
          </label>
          <input
            id="custom-festival-name"
            type="text"
            required
            value={customFestivalName}
            onChange={(e) => setCustomFestivalName(e.target.value)}
            placeholder="e.g., Jagaddhatri Puja or Shyama Sangeet Utsav"
            className="mt-1.5 w-full rounded-lg border border-gold-300 bg-white px-3 py-2 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500"
          />
          {fieldErrors.customFestivalName && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.customFestivalName[0]}</p>
          )}
        </div>
      )}

      {/* Location (City & State) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="city" className="block text-sm font-semibold text-maroon-950">
            City / Town <span className="text-red-500">*</span>
          </label>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-maroon-400">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <input
              id="city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g., Cuttack, Kolkata, Mumbai"
              className="w-full rounded-xl border border-gold-200 bg-white py-2.5 pr-3 pl-10 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20"
            />
          </div>
          {fieldErrors.city && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.city[0]}</p>
          )}
        </div>

        <div>
          <label htmlFor="state" className="block text-sm font-semibold text-maroon-950">
            State / Province <span className="text-red-500">*</span>
          </label>
          <input
            id="state"
            type="text"
            required
            value={state}
            onChange={(e) => setState(e.target.value)}
            placeholder="e.g., Odisha, West Bengal, Maharashtra"
            className="mt-1 w-full rounded-xl border border-gold-200 bg-white px-3 py-2.5 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20"
          />
          {fieldErrors.state && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.state[0]}</p>
          )}
        </div>
      </div>

      {/* Address */}
      <div>
        <label htmlFor="address" className="block text-sm font-semibold text-maroon-950">
          Venue / Pandal Address (Optional)
        </label>
        <input
          id="address"
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="e.g., Choudhury Bazar Pandal Ground"
          className="mt-1 w-full rounded-xl border border-gold-200 bg-white px-3 py-2.5 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20"
        />
      </div>

      {/* Contact Details */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-email" className="block text-sm font-semibold text-maroon-950">
            Official Email (Optional)
          </label>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-maroon-400">
              <Mail className="h-4 w-4" aria-hidden="true" />
            </span>
            <input
              id="contact-email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="committee@example.org"
              className="w-full rounded-xl border border-gold-200 bg-white py-2.5 pr-3 pl-10 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20"
            />
          </div>
          {fieldErrors.contactEmail && (
            <p className="mt-1 text-xs text-red-600">{fieldErrors.contactEmail[0]}</p>
          )}
        </div>

        <div>
          <label htmlFor="contact-phone" className="block text-sm font-semibold text-maroon-950">
            Contact Helpline Phone (Optional)
          </label>
          <div className="relative mt-1">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-maroon-400">
              <Phone className="h-4 w-4" aria-hidden="true" />
            </span>
            <input
              id="contact-phone"
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-gold-200 bg-white py-2.5 pr-3 pl-10 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20"
            />
          </div>
        </div>
      </div>

      {/* Description */}
      <div>
        <label htmlFor="description" className="block text-sm font-semibold text-maroon-950">
          Committee Overview / History
        </label>
        <textarea
          id="description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Share a brief description or heritage of your Puja Committee..."
          className="mt-1 w-full rounded-xl border border-gold-200 bg-white p-3 text-sm text-maroon-950 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20"
        />
        {fieldErrors.description && (
          <p className="mt-1 text-xs text-red-600">{fieldErrors.description[0]}</p>
        )}
      </div>

      {/* Submit Button */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-maroon-700 px-6 py-3 text-sm font-semibold text-gold-200 shadow-md transition-all hover:bg-maroon-800 disabled:opacity-60"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Initializing Committee Workspace...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Create Committee Workspace
            </>
          )}
        </button>
        <p className="mt-2 text-center text-xs text-maroon-600">
          As creator, you will automatically be assigned as Committee Administrator.
        </p>
      </div>
    </form>
  );
}
