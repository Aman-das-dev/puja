"use client";

import { useEffect, useState } from "react";
import {
  FileClock,
  Filter,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Shield,
} from "lucide-react";

import { Suspense } from "react";

export const dynamic = "force-dynamic";
export const instant = false;

export default function AdminAuditLogsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-stone-500">Loading audit logs...</div>}>
      <AuditLogsContent />
    </Suspense>
  );
}

interface AuditLogEntry {
  id: string;
  action: string;
  userName?: string;
  userEmail?: string;
  committeeName?: string;
  committeeSlug?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

function AuditLogsContent() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [action, setAction] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLogs, setTotalLogs] = useState(0);

  const fetchLogs = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: "20",
      });
      if (action) q.set("action", action);
      if (startDate) q.set("startDate", startDate);
      if (endDate) q.set("endDate", endDate);

      const res = await fetch(`/api/admin/audit-logs?${q.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load audit logs");
      }

      setLogs(json.data.logs);
      setTotalPages(json.data.pagination.totalPages);
      setTotalLogs(json.data.pagination.total);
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
          page: page.toString(),
          limit: "20",
        });
        if (action) q.set("action", action);
        if (startDate) q.set("startDate", startDate);
        if (endDate) q.set("endDate", endDate);

        const res = await fetch(`/api/admin/audit-logs?${q.toString()}`);
        const json = await res.json();

        if (!ignore && json.success) {
          setLogs(json.data.logs);
          setTotalPages(json.data.pagination.totalPages);
          setTotalLogs(json.data.pagination.total);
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
  }, [page, action]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLogs(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl flex items-center gap-2.5">
          <FileClock className="text-amber-600" size={28} />
          Platform Audit Logs
        </h1>
        <p className="mt-1 text-xs text-stone-600 sm:text-sm">
          Immutable forensic record of all administrative, financial, workspace, and security actions.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800 flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <form
        onSubmit={handleFilterSubmit}
        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm flex flex-wrap items-center gap-3"
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-600">
          <Filter size={14} className="text-stone-400" />
          <span>Filters:</span>
        </div>

        <input
          type="text"
          placeholder="Filter by Action (e.g. USER_STATUS_UPDATED)"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-800 min-w-[200px]"
        />

        <div className="flex items-center gap-1.5">
          <label htmlFor="aud-start" className="text-xs text-stone-500">From:</label>
          <input
            id="aud-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-800"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <label htmlFor="aud-end" className="text-xs text-stone-500">To:</label>
          <input
            id="aud-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-800"
          />
        </div>

        <button
          type="submit"
          className="rounded-lg bg-stone-900 px-3.5 py-1 text-xs font-semibold text-white hover:bg-stone-800"
        >
          Apply
        </button>

        {(action || startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setAction("");
              setStartDate("");
              setEndDate("");
              setPage(1);
            }}
            className="text-xs text-stone-500 underline hover:text-stone-800"
          >
            Reset
          </button>
        )}

        <div className="ml-auto text-xs text-stone-500">
          Total Logs: <strong className="text-stone-900">{totalLogs}</strong>
        </div>
      </form>

      {/* Logs Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <p className="text-sm font-medium text-stone-500">Loading audit records...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-xs text-stone-500">
            No audit records match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 font-semibold text-stone-600">
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Committee</th>
                  <th className="py-3 px-4">Safe Metadata</th>
                  <th className="py-3 px-4">IP Address</th>
                  <th className="py-3 px-4 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-stone-700 font-mono text-[11px]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="py-3 px-4 font-bold text-stone-900 font-sans">
                      <span className="inline-flex items-center gap-1 rounded bg-stone-100 px-2 py-0.5 text-stone-800 border border-stone-200">
                        <Shield size={10} className="text-amber-600" />
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-sans">
                      <div className="font-medium text-stone-900">{log.userName || "Unknown"}</div>
                      <div className="text-[10px] text-stone-500">{log.userEmail || "—"}</div>
                    </td>
                    <td className="py-3 px-4 font-sans text-stone-600">
                      {log.committeeName ? (
                        <span>
                          {log.committeeName}{" "}
                          <span className="text-[10px] text-stone-400">({log.committeeSlug})</span>
                        </span>
                      ) : (
                        <span className="text-stone-400">Global / System</span>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate text-stone-600">
                      {log.metadata ? JSON.stringify(log.metadata) : "—"}
                    </td>
                    <td className="py-3 px-4 text-stone-500 font-sans">
                      {log.ipAddress || "127.0.0.1"}
                    </td>
                    <td className="py-3 px-4 text-right text-stone-500 font-sans">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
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
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-stone-300 p-1.5 text-stone-600 hover:bg-stone-50 disabled:opacity-40"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
