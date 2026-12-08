"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  FileText,
  Download,
  Filter,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import type { ReportType } from "@/types";

import { Suspense } from "react";

export const dynamic = "force-dynamic";
export const instant = false;

export default function CommitteeReportsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-maroon-800">Loading committee reports...</div>}>
      <CommitteeReportsContent params={params} />
    </Suspense>
  );
}

interface ReportRecord {
  id: string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  date?: string;
  title?: string;
  festivalType?: string;
  startDate?: string;
  location?: string;
  skills?: string;
  type?: string;
  description?: string;
  donorOrPayee?: string;
  formattedAmount?: string;
}

function CommitteeReportsContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);

  const [activeTab, setActiveTab] = useState<ReportType>("members");
  const [records, setRecords] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const fetchReport = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({
        type: activeTab,
        page: page.toString(),
        limit: "15",
      });
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);
      if (status) q.set("status", status);

      const res = await fetch(`/api/workspaces/${slug}/reports?${q.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load report");
      }

      setRecords(json.data.records);
      setTotalPages(json.data.pagination.totalPages);
      setTotalCount(json.data.pagination.total);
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
        const q = new URLSearchParams({
          type: activeTab,
          page: page.toString(),
          limit: "15",
        });
        if (startDate) q.set("startDate", startDate);
        if (endDate) q.set("endDate", endDate);
        if (status) q.set("status", status);

        const res = await fetch(`/api/workspaces/${slug}/reports?${q.toString()}`);
        const json = await res.json();

        if (!ignore && json.success) {
          setRecords(json.data.records);
          setTotalPages(json.data.pagination.totalPages);
          setTotalCount(json.data.pagination.total);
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
  }, [slug, activeTab, page]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchReport(true);
  };

  const exportUrl = `/api/workspaces/${slug}/reports/export?type=${activeTab}${
    startDate ? `&startDate=${startDate}` : ""
  }${endDate ? `&endDate=${endDate}` : ""}${status ? `&status=${status}` : ""}`;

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
              <FileText className="text-gold-600" size={28} />
              Committee Reports & Exports
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              Download sanitized operational summaries with spreadsheet injection protection.
            </p>
          </div>

          <a
            href={exportUrl}
            download
            className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-4 py-2 text-xs font-semibold text-amber-100 shadow transition-colors hover:bg-maroon-800"
          >
            <Download size={15} />
            Export CSV ({activeTab})
          </a>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-stone-200">
          {(["members", "events", "volunteers", "finance"] as ReportType[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveTab(tab);
                setPage(1);
              }}
              className={`pb-3 px-4 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 ${
                activeTab === tab
                  ? "border-maroon-800 text-maroon-900"
                  : "border-transparent text-stone-500 hover:text-stone-800"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Filter Controls */}
        <form
          onSubmit={handleFilterSubmit}
          className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm flex flex-wrap items-center gap-3"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-600">
            <Filter size={14} className="text-gold-600" />
            <span>Filters:</span>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="rep-start" className="text-xs text-stone-500">From:</label>
            <input
              id="rep-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-800"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="rep-end" className="text-xs text-stone-500">To:</label>
            <input
              id="rep-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-800"
            />
          </div>

          <button
            type="submit"
            className="rounded-lg bg-maroon-800 px-3 py-1 text-xs font-semibold text-amber-100 shadow transition-colors hover:bg-maroon-700"
          >
            Apply
          </button>

          {(startDate || endDate || status) && (
            <button
              type="button"
              onClick={() => {
                setStartDate("");
                setEndDate("");
                setStatus("");
                setPage(1);
              }}
              className="text-xs text-stone-500 underline hover:text-stone-800"
            >
              Reset
            </button>
          )}

          <div className="ml-auto text-xs text-stone-500">
            Total records: <span className="font-semibold text-maroon-950">{totalCount}</span>
          </div>
        </form>

        {/* Reports Data Table */}
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <p className="text-sm font-medium text-stone-500">Loading {activeTab} report...</p>
            </div>
          ) : error ? (
            <div className="p-6 text-rose-800 flex items-start gap-3">
              <AlertCircle size={20} className="shrink-0 text-rose-600" />
              <div>
                <h2 className="font-semibold text-sm">Failed to load report</h2>
                <p className="mt-1 text-xs">{error}</p>
              </div>
            </div>
          ) : records.length === 0 ? (
            <div className="py-16 text-center text-xs text-stone-500">
              No {activeTab} records match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 font-semibold text-stone-600">
                    {activeTab === "members" && (
                      <>
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Role</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Joined</th>
                      </>
                    )}
                    {activeTab === "events" && (
                      <>
                        <th className="py-3 px-4">Title</th>
                        <th className="py-3 px-4">Festival</th>
                        <th className="py-3 px-4">Start Date</th>
                        <th className="py-3 px-4">Location</th>
                        <th className="py-3 px-4">Status</th>
                      </>
                    )}
                    {activeTab === "volunteers" && (
                      <>
                        <th className="py-3 px-4">Name</th>
                        <th className="py-3 px-4">Email</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Skills</th>
                        <th className="py-3 px-4">Applied</th>
                      </>
                    )}
                    {activeTab === "finance" && (
                      <>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Description</th>
                        <th className="py-3 px-4">Donor / Category</th>
                        <th className="py-3 px-4">Amount</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Date</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-700">
                  {records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-stone-50/70 transition-colors">
                      {activeTab === "members" && (
                        <>
                          <td className="py-3 px-4 font-semibold text-maroon-950">{rec.name}</td>
                          <td className="py-3 px-4 text-stone-600">{rec.email}</td>
                          <td className="py-3 px-4">{rec.role}</td>
                          <td className="py-3 px-4">
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              {rec.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-stone-500">
                            {rec.date ? new Date(rec.date).toLocaleDateString() : ""}
                          </td>
                        </>
                      )}
                      {activeTab === "events" && (
                        <>
                          <td className="py-3 px-4 font-semibold text-maroon-950">{rec.title}</td>
                          <td className="py-3 px-4">{rec.festivalType}</td>
                          <td className="py-3 px-4">
                            {rec.startDate ? new Date(rec.startDate).toLocaleDateString() : ""}
                          </td>
                          <td className="py-3 px-4 text-stone-600">{rec.location || "—"}</td>
                          <td className="py-3 px-4">
                            <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-maroon-800">
                              {rec.status}
                            </span>
                          </td>
                        </>
                      )}
                      {activeTab === "volunteers" && (
                        <>
                          <td className="py-3 px-4 font-semibold text-maroon-950">{rec.name}</td>
                          <td className="py-3 px-4 text-stone-600">{rec.email}</td>
                          <td className="py-3 px-4">
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                              {rec.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-stone-500">{rec.skills || "—"}</td>
                          <td className="py-3 px-4 text-stone-500">
                            {rec.date ? new Date(rec.date).toLocaleDateString() : ""}
                          </td>
                        </>
                      )}
                      {activeTab === "finance" && (
                        <>
                          <td className="py-3 px-4 font-semibold">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] ${
                                rec.type === "DONATION"
                                  ? "bg-emerald-50 text-emerald-800"
                                  : "bg-rose-50 text-rose-800"
                              }`}
                            >
                              {rec.type}
                            </span>
                          </td>
                          <td className="py-3 px-4">{rec.description}</td>
                          <td className="py-3 px-4 text-stone-600">{rec.donorOrPayee}</td>
                          <td
                            className={`py-3 px-4 font-bold ${
                              rec.type === "DONATION" ? "text-emerald-800" : "text-rose-800"
                            }`}
                          >
                            {rec.formattedAmount}
                          </td>
                          <td className="py-3 px-4">{rec.status}</td>
                          <td className="py-3 px-4 text-stone-500">
                            {rec.date ? new Date(rec.date).toLocaleDateString() : ""}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="border-t border-stone-200 px-4 py-3 flex items-center justify-between">
              <span className="text-xs text-stone-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-50 disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-50 disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
