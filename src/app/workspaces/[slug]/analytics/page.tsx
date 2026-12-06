"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  BarChart3,
  Users,
  Calendar,
  HeartHandshake,
  IndianRupee,
  Clock,
  ArrowLeft,
  Filter,
  CheckCircle2,
  AlertCircle,
  FileText,
} from "lucide-react";
import type { CommitteeAnalyticsData } from "@/types";

import { Suspense } from "react";

export const dynamic = "force-dynamic";
export const instant = false;

export default function CommitteeAnalyticsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-maroon-800">Loading committee analytics...</div>}>
      <CommitteeAnalyticsContent params={params} />
    </Suspense>
  );
}

function CommitteeAnalyticsContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);

  const [data, setData] = useState<CommitteeAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const fetchAnalytics = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams();
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);

      const res = await fetch(`/api/workspaces/${slug}/analytics?${q.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load committee analytics");
      }

      setData(json.data);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const q = new URLSearchParams();
        if (startDate) q.set("startDate", startDate);
        if (endDate) q.set("endDate", endDate);

        const res = await fetch(`/api/workspaces/${slug}/analytics?${q.toString()}`);
        const json = await res.json();

        if (!ignore && json.success) {
          setData(json.data);
        }
      } catch (err: unknown) {
        if (!ignore) setError((err as Error).message);
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, [slug]);

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    fetchAnalytics(true);
  };

  return (
    <div className="min-h-screen bg-stone-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Navigation & Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href={`/workspaces/${slug}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900 transition-colors mb-2"
            >
              <ArrowLeft size={14} /> Back to Workspace
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-maroon-950 sm:text-3xl flex items-center gap-2.5">
              <BarChart3 className="text-gold-600" size={28} />
              Committee Analytics & Insights
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Aggregated real-time metrics across memberships, volunteers, events, and finances.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/workspaces/${slug}/reports`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-white px-4 py-2 text-xs font-semibold text-maroon-900 shadow-sm transition-colors hover:bg-gold-50"
            >
              <FileText size={15} />
              Detailed Reports & Exports
            </Link>
          </div>
        </div>

        {/* Date Filter Bar */}
        <form
          onSubmit={handleApplyFilter}
          className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm flex flex-wrap items-center gap-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-600">
            <Filter size={15} className="text-gold-600" />
            <span>Filter Period:</span>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="start-date" className="text-xs text-stone-500">From:</label>
            <input
              id="start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-maroon-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="end-date" className="text-xs text-stone-500">To:</label>
            <input
              id="end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-800 focus:outline-none focus:ring-2 focus:ring-maroon-600"
            />
          </div>

          <button
            type="submit"
            className="rounded-lg bg-maroon-800 px-3.5 py-1.5 text-xs font-semibold text-amber-100 shadow transition-colors hover:bg-maroon-700"
          >
            Apply Dates
          </button>

          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate("");
                setEndDate("");
              }}
              className="text-xs text-stone-500 underline hover:text-stone-800"
            >
              Clear
            </button>
          )}
        </form>

        {loading ? (
          <div className="flex h-64 items-center justify-center rounded-2xl border border-stone-200 bg-white">
            <p className="text-sm font-medium text-stone-500">Loading analytics metrics...</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 flex items-start gap-3">
            <AlertCircle size={20} className="shrink-0 text-rose-600" />
            <div>
              <h2 className="font-semibold text-sm">Failed to load analytics</h2>
              <p className="mt-1 text-xs">{error}</p>
            </div>
          </div>
        ) : data ? (
          <>
            {/* Top Metrics Grid */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {/* Membership Card */}
              <div className="rounded-2xl border border-gold-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Members
                  </span>
                  <span className="rounded-xl bg-gold-100 p-2 text-maroon-800">
                    <Users size={18} />
                  </span>
                </div>
                <p className="mt-3 text-3xl font-bold text-maroon-950">
                  {data.members.total}
                </p>
                <div className="mt-2 flex items-center gap-3 text-xs text-stone-600">
                  <span className="text-emerald-700 font-semibold">
                    {data.members.active} Active
                  </span>
                  <span>•</span>
                  <span className="text-amber-700 font-semibold">
                    {data.members.pending} Pending
                  </span>
                </div>
              </div>

              {/* Volunteers Card */}
              <div className="rounded-2xl border border-gold-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Volunteers
                  </span>
                  <span className="rounded-xl bg-gold-100 p-2 text-maroon-800">
                    <HeartHandshake size={18} />
                  </span>
                </div>
                <p className="mt-3 text-3xl font-bold text-maroon-950">
                  {data.volunteers.approvedVolunteers}
                </p>
                <div className="mt-2 flex items-center gap-3 text-xs text-stone-600">
                  <span>{data.volunteers.completedShifts} / {data.volunteers.totalShifts} Shifts Completed</span>
                </div>
              </div>

              {/* Events Card */}
              <div className="rounded-2xl border border-gold-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                    Events
                  </span>
                  <span className="rounded-xl bg-gold-100 p-2 text-maroon-800">
                    <Calendar size={18} />
                  </span>
                </div>
                <p className="mt-3 text-3xl font-bold text-maroon-950">
                  {data.events.total}
                </p>
                <div className="mt-2 flex items-center gap-3 text-xs text-stone-600">
                  <span className="text-emerald-700 font-semibold">
                    {data.events.upcoming} Upcoming
                  </span>
                  <span>•</span>
                  <span>{data.events.completed} Completed</span>
                </div>
              </div>

              {/* Net Recorded Balance Card */}
              <div className="rounded-2xl border border-gold-300 bg-gradient-to-br from-amber-50 to-gold-50 p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-maroon-900">
                    Net Balance
                  </span>
                  <span className="rounded-xl bg-gold-200 p-2 text-maroon-900">
                    <IndianRupee size={18} />
                  </span>
                </div>
                <p className={`mt-3 text-2xl font-bold ${data.finances.netRecordedBalancePaise >= 0 ? "text-emerald-800" : "text-rose-800"}`}>
                  {data.finances.formattedNetBalance}
                </p>
                <p className="mt-1 text-[11px] text-stone-500 leading-tight">
                  Net Recorded Balance (Not Audited Bank Statement)
                </p>
              </div>
            </div>

            {/* Financial Details Summary */}
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-maroon-950 flex items-center gap-2">
                <IndianRupee className="text-gold-600" size={18} />
                Financial Collection & Expense Health
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
                  <span className="text-xs font-semibold text-emerald-800">Verified Collections</span>
                  <p className="mt-1 text-xl font-bold text-emerald-950">
                    {data.finances.formattedVerifiedDonations}
                  </p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">Excludes pending, cancelled & refunded</p>
                </div>

                <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4">
                  <span className="text-xs font-semibold text-amber-800">Pending Verification</span>
                  <p className="mt-1 text-xl font-bold text-amber-950">
                    {data.finances.formattedPendingDonations}
                  </p>
                  <p className="text-[11px] text-amber-700 mt-0.5">Awaiting finance officer approval</p>
                </div>

                <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-4">
                  <span className="text-xs font-semibold text-rose-800">Approved Expenses</span>
                  <p className="mt-1 text-xl font-bold text-rose-950">
                    {data.finances.formattedApprovedExpenses}
                  </p>
                  <p className="text-[11px] text-rose-700 mt-0.5">Finalized committee payouts</p>
                </div>

                <div className="rounded-xl border border-stone-100 bg-stone-50 p-4">
                  <span className="text-xs font-semibold text-stone-700">Pending Expenses</span>
                  <p className="mt-1 text-xl font-bold text-stone-900">
                    {data.finances.formattedPendingExpenses}
                  </p>
                  <p className="text-[11px] text-stone-500 mt-0.5">Under dual-authorization review</p>
                </div>
              </div>
            </div>

            {/* Recent Activity Log */}
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-maroon-950 flex items-center gap-2">
                <Clock className="text-gold-600" size={18} />
                Recent Committee Audit Activity
              </h2>
              <div className="mt-4 divide-y divide-stone-100">
                {data.recentActivity.length === 0 ? (
                  <p className="py-4 text-xs text-stone-500">No activity recorded for this period.</p>
                ) : (
                  data.recentActivity.map((act) => (
                    <div key={act.id} className="py-3 flex items-start justify-between gap-4">
                      <div className="space-y-0.5">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-maroon-900">
                          <CheckCircle2 size={13} className="text-emerald-600" />
                          {act.action.replace(/_/g, " ")}
                        </span>
                        <p className="text-xs text-stone-600">
                          Actor: {act.actorName || act.actorEmail || "System"}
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
          </>
        ) : null}
      </div>
    </div>
  );
}
