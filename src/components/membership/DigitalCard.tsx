"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Copy, Check, ExternalLink, Shield, CheckCircle } from "lucide-react";
import type { SafeMembership } from "@/types";

interface DigitalCardProps {
  membership: SafeMembership;
  qrDataUrl?: string;
}

export function DigitalCard({ membership, qrDataUrl }: DigitalCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyId = () => {
    navigator.clipboard.writeText(membership.membershipNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formattedDate = new Date(membership.issuedAt).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <div className="max-w-md mx-auto w-full">
      {/* Card Wrapper (CR80 Proportion 1.58:1) */}
      <div className="relative rounded-3xl overflow-hidden shadow-2xl border-2 border-amber-300/80 bg-gradient-to-br from-maroon-950 via-maroon-900 to-maroon-950 text-white p-6 transition transform hover:-translate-y-1">
        {/* Subtle Decorative Golden Aura */}
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-amber-400/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 bg-rose-500/10 rounded-full blur-2xl pointer-events-none" />

        {/* Card Header */}
        <div className="flex items-center justify-between border-b border-amber-400/30 pb-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-serif font-black tracking-wide text-lg text-amber-300">
                PujaSphere
              </span>
              <span className="text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded bg-amber-400/20 text-amber-200 border border-amber-400/40">
                Official Pass
              </span>
            </div>
            <div className="text-xs text-rose-200/90 font-medium tracking-wide mt-0.5 truncate max-w-[240px]">
              {membership.committeeName || "Festival Committee"}
            </div>
          </div>
          <div className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold">
            <CheckCircle className="w-3.5 h-3.5" />
            {membership.status}
          </div>
        </div>

        {/* Card Body Grid */}
        <div className="grid grid-cols-3 gap-4 items-center">
          {/* Member Details (2 cols) */}
          <div className="col-span-2 space-y-3">
            <div>
              <span className="text-[10px] uppercase font-semibold text-amber-300/70 tracking-wider block">
                Member Name
              </span>
              <div className="font-serif font-bold text-lg text-white truncate">
                {membership.userName || "Official Member"}
              </div>
            </div>

            <div>
              <span className="text-[10px] uppercase font-semibold text-amber-300/70 tracking-wider block">
                Membership ID
              </span>
              <div className="font-mono font-bold text-base text-amber-200 tracking-wider">
                {membership.membershipNumber}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[9px] uppercase font-semibold text-amber-300/70 tracking-wider block">
                  Role
                </span>
                <span className="text-stone-200 font-medium flex items-center gap-1 text-[11px]">
                  <Shield className="w-3 h-3 text-amber-400" />
                  {membership.role.replace(/_/g, " ")}
                </span>
              </div>
              <div>
                <span className="text-[9px] uppercase font-semibold text-amber-300/70 tracking-wider block">
                  Issued
                </span>
                <span className="text-stone-300 text-[11px] font-mono">
                  {formattedDate}
                </span>
              </div>
            </div>
          </div>

          {/* QR Code Container (1 col) */}
          <div className="col-span-1 flex flex-col items-center justify-center">
            <div className="p-2 bg-white rounded-2xl shadow-inner border border-amber-300/60 w-24 h-24 flex items-center justify-center">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt="QR Verification"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-[9px] text-maroon-900 font-mono text-center">
                  Official QR Secure Pass
                </div>
              )}
            </div>
            <span className="text-[8px] text-amber-200/80 uppercase font-mono tracking-wider mt-1.5">
              Scan to Verify
            </span>
          </div>
        </div>

        {/* Card Footer Stripe */}
        <div className="mt-4 pt-2.5 border-t border-amber-400/20 flex items-center justify-between text-[10px] text-amber-200/70">
          <span>Digital Identity Protocol v4.0</span>
          <span>Verified by PujaSphere Trust Registry</span>
        </div>
      </div>

      {/* Action Buttons Below Card */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <a
          href={`/api/memberships/${membership.id}/card`}
          target="_blank"
          rel="noreferrer"
          className="px-4 py-2 rounded-xl bg-maroon-900 text-amber-100 hover:bg-maroon-800 text-xs font-semibold transition shadow flex items-center gap-1.5"
        >
          <Download className="w-4 h-4 text-amber-300" /> Download PDF Card
        </a>

        <button
          onClick={handleCopyId}
          className="px-4 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 text-xs font-semibold transition shadow-sm flex items-center gap-1.5"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-600" /> Copied!
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-stone-400" /> Copy Member ID
            </>
          )}
        </button>

        <Link
          href={`/verify/membership/${membership.id}`}
          target="_blank"
          className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-maroon-900 hover:bg-amber-100 text-xs font-semibold transition shadow-sm flex items-center gap-1.5"
        >
          <ExternalLink className="w-3.5 h-3.5 text-amber-700" /> Online Verification
        </Link>
      </div>
    </div>
  );
}
