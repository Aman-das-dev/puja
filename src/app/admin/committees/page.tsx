"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Search,
  Filter,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";
import type { AdminCommitteeItem } from "@/app/api/admin/committees/route";

import { Suspense } from "react";

export const dynamic = "force-dynamic";
export const instant = false;

export default function AdminCommitteesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-stone-500">Loading committee management...</div>}>
      <AdminCommitteesContent />
    </Suspense>
  );
}

function AdminCommitteesContent() {
  const [committees, setCommittees] = useState<AdminCommitteeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCommittees, setTotalCommittees] = useState(0);

  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const fetchCommittees = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({
        page: page.toString(),
        limit: "15",
      });
      if (search) q.set("search", search);
      if (status) q.set("status", status);

      const res = await fetch(`/api/admin/committees?${q.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load committees");
      }

      setCommittees(json.data.committees);
      setTotalPages(json.data.pagination.totalPages);
      setTotalCommittees(json.data.pagination.total);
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
          limit: "15",
        });
        if (search) q.set("search", search);
        if (status) q.set("status", status);

        const res = await fetch(`/api/admin/committees?${q.toString()}`);
        const json = await res.json();

        if (!ignore && json.success) {
          setCommittees(json.data.committees);
          setTotalPages(json.data.pagination.totalPages);
          setTotalCommittees(json.data.pagination.total);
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
  }, [page, status]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchCommittees(true);
  };

  const handleStatusChange = async (committee: AdminCommitteeItem, newStatus: string) => {
    const confirmPrompt = `Are you sure you want to change status of ${committee.name} to ${newStatus}?`;
    if (!window.confirm(confirmPrompt)) return;

    setMutatingId(committee.id);
    setActionMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/committees/${committee.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          reason: `Admin status update to ${newStatus}`,
        }),
      });

      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to update committee status");
      }

      setActionMessage(json.message);
      fetchCommittees();
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setMutatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl flex items-center gap-2.5">
          <Building2 className="text-amber-600" size={28} />
          Committee Administration
        </h1>
        <p className="mt-1 text-xs text-stone-600 sm:text-sm">
          Inspect, manage, and toggle status of all registered Puja & festival committees.
        </p>
      </div>

      {actionMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          {actionMessage}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800 flex items-center gap-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          {error}
        </div>
      )}

      {/* Filter / Search Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm flex flex-wrap items-center gap-3"
      >
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Search size={15} className="text-stone-400" />
          <input
            type="text"
            placeholder="Search by name, slug, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs text-stone-800 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 border-l border-stone-200 pl-3">
          <Filter size={14} className="text-stone-400" />
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-stone-300 px-2 py-1 text-xs text-stone-800 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>

          <button
            type="submit"
            className="rounded-lg bg-stone-900 px-3.5 py-1 text-xs font-semibold text-white hover:bg-stone-800"
          >
            Search
          </button>
        </div>

        <div className="ml-auto text-xs text-stone-500">
          Total Committees: <strong className="text-stone-900">{totalCommittees}</strong>
        </div>
      </form>

      {/* Committees Table */}
      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <p className="text-sm font-medium text-stone-500">Loading committees...</p>
          </div>
        ) : committees.length === 0 ? (
          <div className="py-16 text-center text-xs text-stone-500">
            No committees found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 font-semibold text-stone-600">
                  <th className="py-3 px-4">Committee</th>
                  <th className="py-3 px-4">Festival Types</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Members</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-stone-700">
                {committees.map((c) => (
                  <tr key={c.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                        {c.name}
                        <Link
                          href={`/workspaces/${c.slug}`}
                          target="_blank"
                          className="text-stone-400 hover:text-stone-700"
                        >
                          <ExternalLink size={12} />
                        </Link>
                      </div>
                      <div className="text-[11px] text-stone-500">/{c.slug}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {c.festivalTypes?.map((f) => (
                          <span
                            key={f}
                            className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-900 border border-amber-200"
                          >
                            {f.replace(/_/g, " ")}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-stone-600">
                      {c.city}, {c.state}
                    </td>
                    <td className="py-3 px-4 font-semibold text-stone-800">
                      {c.memberCount}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          c.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-stone-500">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {c.status === "SUSPENDED" ? (
                        <button
                          type="button"
                          disabled={mutatingId === c.id}
                          onClick={() => handleStatusChange(c, "ACTIVE")}
                          className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          Reactivate
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={mutatingId === c.id}
                          onClick={() => handleStatusChange(c, "SUSPENDED")}
                          className="rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                        >
                          Suspend
                        </button>
                      )}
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
