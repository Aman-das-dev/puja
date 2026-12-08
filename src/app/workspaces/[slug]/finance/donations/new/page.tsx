"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  IndianRupee,
  User,
  Mail,
  Phone,
  AlertCircle,
} from "lucide-react";
import type { SafeEvent } from "@/types";

export default function RecordDonationPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-maroon-800">Loading donation desk...</div>}>
      <RecordDonationContent />
    </React.Suspense>
  );
}

function RecordDonationContent() {
  const params = useParams();
  const router = useRouter();
  const slug = params?.slug as string;

  const [formData, setFormData] = useState({
    donorName: "",
    isAnonymous: false,
    donorEmail: "",
    donorPhone: "",
    amount: "",
    paymentMethod: "CASH",
    purpose: "Puja General Fund",
    transactionReference: "",
    donationDate: new Date().toISOString().slice(0, 10),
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
        donorName: formData.isAnonymous ? "Anonymous Donor" : (formData.donorName.trim() || "Anonymous Donor"),
        isAnonymous: formData.isAnonymous,
        donorEmail: formData.donorEmail.trim() || undefined,
        donorPhone: formData.donorPhone.trim() || undefined,
        amount: formData.amount,
        paymentMethod: formData.paymentMethod,
        purpose: formData.purpose.trim() || "Puja General Fund",
        transactionReference: formData.transactionReference.trim() || undefined,
        donationDate: formData.donationDate ? new Date(formData.donationDate).toISOString() : undefined,
        eventId: formData.eventId || undefined,
        internalNotes: formData.internalNotes.trim() || undefined,
      };

      const res = await fetch(`/api/workspaces/${slug}/donations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to record donation");
      }

      router.push(`/workspaces/${slug}/finance`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to record donation");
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
              <IndianRupee className="text-gold-500" size={24} />
              Record Donation / Chanda
            </h1>
            <p className="mt-1 text-xs text-maroon-700 sm:text-sm">
              Record voluntary donor contributions. Donations are held in PENDING_VERIFICATION until authorized.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800 flex items-center gap-2">
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Anonymous Toggle */}
            <div className="flex items-center gap-3 rounded-xl border border-gold-100 bg-gold-50/50 p-3.5">
              <input
                id="isAnonymous"
                type="checkbox"
                checked={formData.isAnonymous}
                onChange={(e) => setFormData({ ...formData, isAnonymous: e.target.checked })}
                className="h-4 w-4 rounded border-gold-300 text-maroon-900 focus:ring-maroon-700"
              />
              <label htmlFor="isAnonymous" className="text-xs font-semibold text-maroon-950 cursor-pointer">
                Anonymous Contribution (Donor identity withheld from public reports and digital receipts)
              </label>
            </div>

            {/* Donor Name */}
            {!formData.isAnonymous && (
              <div className="space-y-1">
                <label className="text-xs font-bold text-maroon-900">
                  Donor Full Name <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <User size={15} className="absolute left-3.5 top-3 text-maroon-400" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Smt. Ananya Sen"
                    value={formData.donorName}
                    onChange={(e) => setFormData({ ...formData, donorName: e.target.value })}
                    className="w-full rounded-xl border border-gold-200 bg-white py-2 pl-9 pr-3 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                  />
                </div>
              </div>
            )}

            {/* Contact Details */}
            {!formData.isAnonymous && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-maroon-800">Donor Email (Optional)</label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3.5 top-3 text-maroon-400" />
                    <input
                      type="email"
                      placeholder="donor@example.com"
                      value={formData.donorEmail}
                      onChange={(e) => setFormData({ ...formData, donorEmail: e.target.value })}
                      className="w-full rounded-xl border border-gold-200 bg-white py-2 pl-9 pr-3 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-maroon-800">Donor Phone (Optional)</label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3.5 top-3 text-maroon-400" />
                    <input
                      type="tel"
                      placeholder="+91 9876543210"
                      value={formData.donorPhone}
                      onChange={(e) => setFormData({ ...formData, donorPhone: e.target.value })}
                      className="w-full rounded-xl border border-gold-200 bg-white py-2 pl-9 pr-3 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Amount and Payment Method */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
                    placeholder="500.00"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="w-full rounded-xl border border-gold-200 bg-white py-2 pl-8 pr-3 text-xs font-bold text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-maroon-900">Payment Mode</label>
                <select
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI (Google Pay / PhonePe / Paytm)</option>
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS / IMPS)</option>
                  <option value="CHEQUE">Cheque / Demand Draft</option>
                  <option value="OTHER_OFFLINE">Other Offline</option>
                </select>
              </div>
            </div>

            {/* Purpose & Transaction Ref */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-maroon-900">Purpose / Campaign</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Maha Ashtami Bhog / General Fund"
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-maroon-800">
                  Transaction Reference (UTR / Cheque #)
                </label>
                <input
                  type="text"
                  placeholder="e.g. UPI-20261014-998811"
                  value={formData.transactionReference}
                  onChange={(e) => setFormData({ ...formData, transactionReference: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                />
              </div>
            </div>

            {/* Related Event and Date */}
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
                <label className="text-xs font-semibold text-maroon-800">Donation Date</label>
                <input
                  type="date"
                  value={formData.donationDate}
                  onChange={(e) => setFormData({ ...formData, donationDate: e.target.value })}
                  className="w-full rounded-xl border border-gold-200 bg-white px-3 py-2 text-xs text-maroon-950 focus:border-maroon-700 focus:outline-none focus:ring-1 focus:ring-maroon-700"
                />
              </div>
            </div>

            {/* Internal Notes */}
            <div className="space-y-1">
              <label className="text-xs font-semibold text-maroon-800">Internal Audit Notes</label>
              <textarea
                rows={2}
                placeholder="Confidential notes for finance managers..."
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
                {loading ? "Recording Donation..." : "Save Donation Record"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
