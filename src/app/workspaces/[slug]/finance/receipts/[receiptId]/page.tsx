"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Download,
  Printer,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import type { SafeReceipt } from "@/types";

export default function DigitalReceiptViewerPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-maroon-800">Loading receipt details...</div>}>
      <DigitalReceiptContent />
    </React.Suspense>
  );
}

function DigitalReceiptContent() {
  const params = useParams();
  const slug = params?.slug as string;
  const receiptId = params?.receiptId as string;

  const [receipt, setReceipt] = useState<SafeReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    async function fetchReceipt() {
      try {
        const res = await fetch(`/api/workspaces/${slug}/receipts/${receiptId}`);
        const data = await res.json();
        if (ignore) return;
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Failed to load receipt");
        }
        setReceipt(data.data);
      } catch (err: unknown) {
        if (!ignore) {
          setError(err instanceof Error ? err.message : "Failed to load digital receipt");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    if (slug && receiptId) {
      fetchReceipt();
    }
    return () => {
      ignore = true;
    };
  }, [slug, receiptId]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center space-y-2">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-maroon-900 border-r-transparent"></div>
          <p className="text-xs font-semibold text-maroon-700">Loading digital receipt...</p>
        </div>
      </div>
    );
  }

  if (error || !receipt) {
    return (
      <div className="min-h-[calc(100vh-140px)] px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-4">
          <AlertCircle size={32} className="mx-auto text-rose-600" />
          <h2 className="text-lg font-bold text-rose-950">Receipt Unavailable</h2>
          <p className="text-xs text-rose-800">{error || "Unable to display this receipt"}</p>
          <Link
            href={`/workspaces/${slug}/finance`}
            className="inline-block rounded-xl bg-maroon-900 px-4 py-2 text-xs font-semibold text-amber-100"
          >
            Return to Finance Desk
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-8 sm:px-6 lg:px-8 print:p-0 print:m-0">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Navigation & Action Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <Link
            href={`/workspaces/${slug}/finance`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
          >
            <ArrowLeft size={14} />
            Back to Finance Desk
          </Link>

          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-sm hover:bg-stone-50"
            >
              <Printer size={14} />
              Print
            </button>
            <a
              href={`/api/workspaces/${slug}/receipts/${receipt.donationId}/pdf`}
              download
              className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-3.5 py-1.5 text-xs font-semibold text-amber-100 shadow hover:bg-maroon-800"
            >
              <Download size={14} />
              Download Official PDF
            </a>
          </div>
        </div>

        {/* Official Printable Digital Receipt Card */}
        <div className="rounded-2xl border-2 border-gold-300 bg-white shadow-xl overflow-hidden print:border-none print:shadow-none">
          {/* Header Banner: Deep Maroon with Gold Stripe */}
          <div className="bg-maroon-900 px-6 py-6 text-center text-white relative">
            <h1 className="text-xl font-extrabold uppercase tracking-wide text-white sm:text-2xl">
              {receipt.committeeName}
            </h1>
            {receipt.committeeAddress && (
              <p className="mt-1 text-xs text-gold-300 font-medium">
                {receipt.committeeAddress}
              </p>
            )}
            <p className="mt-0.5 text-[11px] text-amber-100/80">
              {[receipt.committeeContactEmail, receipt.committeeContactPhone].filter(Boolean).join(" | ") || "Official Committee Receipt"}
            </p>
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-gold-400" />
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            {/* Title & Metadata Badges */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gold-100 pb-4 gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-maroon-600">
                  Official Record
                </span>
                <h2 className="text-lg font-bold text-maroon-950">
                  DONATION RECEIPT
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-gold-50 border border-gold-200 px-2.5 py-1 text-xs font-mono font-bold text-maroon-900">
                  {receipt.receiptNumber}
                </span>
                <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 size={13} />
                  {receipt.status}
                </span>
              </div>
            </div>

            {/* Receipt Summary Grid */}
            <div className="rounded-xl border border-gold-100 bg-gold-50/30 divide-y divide-gold-100 text-xs">
              <div className="flex items-center justify-between p-3.5">
                <span className="font-semibold text-maroon-700">Received With Thanks From:</span>
                <span className="font-bold text-maroon-950 text-sm">{receipt.donorName}</span>
              </div>
              <div className="flex items-center justify-between p-3.5">
                <span className="font-semibold text-maroon-700">Receipt Issue Date:</span>
                <span className="font-medium text-maroon-900">
                  {new Date(receipt.issueDate).toLocaleDateString("en-IN", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </span>
              </div>
              <div className="flex items-center justify-between p-3.5">
                <span className="font-semibold text-maroon-700">Payment Mode:</span>
                <span className="font-semibold text-stone-800">{receipt.paymentMethod}</span>
              </div>
              <div className="flex items-center justify-between p-3.5">
                <span className="font-semibold text-maroon-700">Purpose / Campaign:</span>
                <span className="font-medium text-maroon-900">{receipt.purpose}</span>
              </div>
              {receipt.eventName && (
                <div className="flex items-center justify-between p-3.5">
                  <span className="font-semibold text-maroon-700">Festival / Event:</span>
                  <span className="font-medium text-maroon-900">{receipt.eventName}</span>
                </div>
              )}
            </div>

            {/* Prominent Amount Box */}
            <div className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/40 p-4 text-center space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                Total Voluntary Contribution
              </div>
              <div className="text-3xl font-black text-maroon-950">
                {receipt.formattedAmount}
              </div>
              <div className="text-[11px] text-amber-800 font-medium">
                Currency: {receipt.currency}
              </div>
            </div>

            {/* Statutory Disclaimer Box */}
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-[11px] text-stone-600 space-y-1 leading-relaxed">
              <div className="font-bold text-stone-800 uppercase tracking-wide flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-stone-500" />
                Statutory Notice & 80G Disclaimer
              </div>
              <p>{receipt.taxExemptionNote}</p>
            </div>

            {/* Signature and Verification Footer */}
            <div className="pt-6 border-t border-gold-200 flex flex-col sm:flex-row items-center justify-between gap-6 text-xs text-maroon-700">
              <div className="text-center sm:text-left space-y-1">
                <div className="h-8 border-b border-stone-300 w-44"></div>
                <p className="font-semibold text-maroon-900">Authorized Signatory</p>
                <p className="text-[10px] text-stone-500">Finance & Accounts Desk</p>
              </div>

              <div className="text-center sm:text-right space-y-1">
                <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 size={13} />
                  Electronically Verified & Issued
                </div>
                <p className="text-[10px] text-stone-400">PujaSphere Multi-Committee Platform</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
