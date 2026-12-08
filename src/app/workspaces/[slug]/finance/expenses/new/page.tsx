"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  AlertCircle,
  Receipt,
} from "lucide-react";
import type { SafeEvent } from "@/types";

export default function RecordExpensePage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-maroon-800">Loading expense desk...</div>}>
      <RecordExpenseContent />
    </React.Suspense>
  );
}

function RecordExpenseContent() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;

  const [formData, setFormData] = useState({
    category: "DECORATION",
    description: "",
    amount: "",
    paymentMethod: "CASH",
    expenseDate: new Date().toISOString().slice(0, 10),
    expenseReference: "",
    documentReference: "",
    eventId: "",
    internalNotes: "",
  });

  const [events, setEvents] = useState<SafeEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadEvents() {
      try {
        const res = await fetch(`/api/workspaces/${slug}/events`);
        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            setEvents(data.data.events || []);
          }
        }
      } catch (err) {
        console.error("Failed to fetch events:", err);
      }
    }
    if (slug) loadEvents();
  }, [slug]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload: Record<string, unknown> = {
        category: formData.category,
        description: formData.description.trim(),
        amount: formData.amount,
        paymentMethod: formData.paymentMethod,
        expenseDate: formData.expenseDate ? new Date(formData.expenseDate).toISOString() : undefined,
        expenseReference: formData.expenseReference.trim() || undefined,
        documentReference: formData.documentReference.trim() || undefined,
        eventId: formData.eventId || undefined,
        internalNotes: formData.internalNotes.trim() || undefined,
      };

      const res = await fetch(`/api/workspaces/${slug}/expenses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to record expense");
      }

      router.push(`/workspaces/${slug}/finance`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record expense");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          href={`/workspaces/${slug}/finance`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          Back to Finance Desk
        </Link>

        <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-md sm:p-8 space-y-6">
          <div className="border-b border-gold-100 pb-4">
            <h1 className="text-xl font-bold text-maroon-950 sm:text-2xl flex items-center gap-2">
              <Receipt className="text-gold-500" size={24} />
              Record Expenditure / Outflow
            </h1>
            <p className="mt-1 text-xs text-maroon-700 sm:text-sm">
              Record committee purchases and festival expenditures. Requires separate manager approval before finalizing.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800 flex items-center gap-2">
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Category and Amount */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-maroon-900">
                  Category <span className="text-rose-600">*</span>
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                >
                  <option value="DECORATION">Decoration & Pandal</option>
                  <option value="PRASAD_AND_FOOD">Prasad & Food (Bhog)</option>
                  <option value="VENUE">Venue & Ground Rental</option>
                  <option value="SOUND_AND_LIGHTING">Sound & Lighting</option>
                  <option value="LOGISTICS">Logistics & Transport</option>
                  <option value="UTILITIES">Utilities (Electricity, Water)</option>
                  <option value="CLEANING">Cleaning & Waste Disposal</option>
                  <option value="SECURITY">Security & Crowd Gates</option>
                  <option value="CULTURAL_PROGRAM">Cultural Program & Artists</option>
                  <option value="OTHER">Other / Miscellaneous</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-maroon-900">
                  Amount in INR (₹) <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-xs font-bold text-maroon-700">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    placeholder="1500.00"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="w-full rounded-xl border border-gold-200 bg-white py-2 pl-8 pr-3 text-xs font-bold text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                  />
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-maroon-900">
                Description / Purpose <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Purchase of fruits and sweets for Maha Saptami Bhog"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
              />
            </div>

            {/* Payment Mode and Date */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-maroon-900">Payment Mode</label>
                <select
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI (Google Pay / PhonePe / Paytm)</option>
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS)</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="OTHER_OFFLINE">Other Offline</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-maroon-800">Expense Date</label>
                <input
                  type="date"
                  value={formData.expenseDate}
                  onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                />
              </div>
            </div>

            {/* Related Event and Bill/Invoice Ref */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-maroon-800">Associated Festival Event</label>
                <select
                  value={formData.eventId}
                  onChange={(e) => setFormData({ ...formData, eventId: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                >
                  <option value="">General Committee Fund (No specific event)</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-maroon-800">
                  Invoice / Bill / Voucher Ref (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. INV-2026-8812"
                  value={formData.documentReference}
                  onChange={(e) => setFormData({ ...formData, documentReference: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                />
              </div>
            </div>

            {/* Internal Notes */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-maroon-800">Internal Audit Notes</label>
              <textarea
                rows={2}
                placeholder="Vendor details, approval justifications..."
                value={formData.internalNotes}
                onChange={(e) => setFormData({ ...formData, internalNotes: e.target.value })}
                className="w-full rounded-xl border border-gold-200 bg-white p-3 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-maroon-900 py-2.5 text-xs font-bold text-amber-100 shadow transition-colors hover:bg-maroon-800 disabled:opacity-50"
              >
                {loading ? "Recording Expense..." : "Submit Expense for Approval"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
