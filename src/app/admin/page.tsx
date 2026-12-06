"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Building2,
  Calendar,
  IndianRupee,
  Activity,
  FileClock,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import type { PlatformAnalyticsData } from "@/types";

import { Suspense } from "react";

export const dynamic = "force-dynamic";
export const instant = false;

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-stone-500">Loading overview...</div>}>
      <AdminOverviewContent />
    </Suspense>
  );
}

function AdminOverviewContent() {
  const [data, setData] = useState<PlatformAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const res = await fetch("/api/admin/analytics");
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.message || "Failed to load platform analytics");
        }
        setData(json.data);
      } catch (err: unknown) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-stone-200 bg-white">
        <p className="text-sm font-medium text-stone-500">Loading platform metrics...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 flex items-start gap-3">
        <AlertCircle size={20} className="shrink-0 text-rose-600" />
        <div>
          <h2 className="font-semibold text-sm">Error Loading Platform Analytics</h2>
          <p className="mt-1 text-xs">{error || "Unable to retrieve data"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          Platform Overview
        </h1>
        <p className="mt-1 text-xs text-stone-600 sm:text-sm">
          High-level operational health and platform-wide administrative telemetry.
        </p>
      </div>

      {/* Top Level Platform Metrics */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Users Card */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Users</span>
            <span className="rounded-xl bg-stone-100 p-2 text-stone-700">
              <Users size={18} />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-stone-900">{data.users.total}</p>
          <div className="mt-2 flex items-center justify-between text-xs text-stone-600">
            <span className="text-emerald-700 font-semibold">{data.users.active} Active</span>
            <span className="text-rose-700 font-semibold">{data.users.suspended} Suspended</span>
            <span className="text-amber-700">{data.users.pendingVerification} Unverified</span>
          </div>
          <div className="mt-4 pt-3 border-t border-stone-100">
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-800 hover:text-maroon-900"
            >
              Manage Users <ArrowRight size={12} />
            </Link>
          </div>
        </div>

        {/* Committees Card */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Committees</span>
            <span className="rounded-xl bg-stone-100 p-2 text-stone-700">
              <Building2 size={18} />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-stone-900">{data.committees.total}</p>
          <div className="mt-2 flex items-center gap-3 text-xs text-stone-600">
            <span className="text-emerald-700 font-semibold">{data.committees.active} Active</span>
            <span>•</span>
            <span className="text-rose-700 font-semibold">{data.committees.suspended} Suspended</span>
          </div>
          <div className="mt-4 pt-3 border-t border-stone-100">
            <Link
              href="/admin/committees"
              className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-800 hover:text-maroon-900"
            >
              Manage Committees <ArrowRight size={12} />
            </Link>
          </div>
        </div>

        {/* Platform Events & Passes */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Workspaces</span>
            <span className="rounded-xl bg-stone-100 p-2 text-stone-700">
              <Calendar size={18} />
            </span>
          </div>
          <p className="mt-3 text-3xl font-bold text-stone-900">{data.events.total}</p>
          <div className="mt-2 text-xs text-stone-600">
            <span>{data.events.published} Published Events across all Puja committees</span>
          </div>
          <div className="mt-4 pt-3 border-t border-stone-100 text-xs text-stone-500">
            Total Memberships: <strong className="text-stone-800">{data.memberships.total}</strong>
          </div>
        </div>

        {/* Platform Finances Card */}
        <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-stone-50 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-900">Total Verified Collections</span>
            <span className="rounded-xl bg-amber-100 p-2 text-amber-900">
              <IndianRupee size={18} />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-800">
            {data.finances.formattedTotalDonations}
          </p>
          <div className="mt-2 text-xs text-stone-600">
            Approved Payouts: <strong className="text-rose-800">{data.finances.formattedTotalExpenses}</strong>
          </div>
          <div className="mt-4 pt-3 border-t border-amber-200/60">
            <Link
              href="/admin/health"
              className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-800 hover:text-maroon-900"
            >
              <Activity size={12} /> View System Health
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Platform Administrative Activity */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <FileClock className="text-amber-600" size={18} />
            Recent Administrative Activity
          </h2>
          <Link
            href="/admin/audit-logs"
            className="text-xs font-semibold text-maroon-800 hover:text-maroon-900 flex items-center gap-1"
          >
            All Audit Records <ArrowRight size={12} />
          </Link>
        </div>

        <div className="divide-y divide-stone-100">
          {data.recentActivity.length === 0 ? (
            <p className="py-6 text-center text-xs text-stone-500">No platform activity recorded yet.</p>
          ) : (
            data.recentActivity.map((act) => (
              <div key={act.id} className="py-3 flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-900">
                      <CheckCircle2 size={13} className="text-emerald-600" />
                      {act.action.replace(/_/g, " ")}
                    </span>
                    {act.committeeName && (
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] text-stone-600">
                        {act.committeeName}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500">
                    Actor: <span className="text-stone-700">{act.userEmail || "System"}</span>
                  </p>
                </div>
                <span className="text-[11px] text-stone-400 whitespace-nowrap">
                  {new Date(act.timestamp).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
