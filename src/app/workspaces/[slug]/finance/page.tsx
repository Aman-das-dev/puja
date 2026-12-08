"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  IndianRupee,
  PlusCircle,
  Download,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  Scale,
  Clock,
  ArrowLeft,
  Filter,
  Receipt,
  Layers,
} from "lucide-react";
import type { SafeDonation, SafeExpense, FinanceSummary } from "@/types";

export default function WorkspaceFinanceDashboardPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-maroon-800">Loading Finance Desk...</div>}>
      <FinanceDashboardContent />
    </React.Suspense>
  );
}

function FinanceDashboardContent() {
  const params = useParams();
  const slug = params?.slug as string;

  const [activeTab, setActiveTab] = useState<"donations" | "expenses" | "breakdown">("donations");
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [donations, setDonations] = useState<SafeDonation[]>([]);
  const [expenses, setExpenses] = useState<SafeExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Filters
  const [donationStatusFilter, setDonationStatusFilter] = useState<string>("");
  const [expenseCategoryFilter, setExpenseCategoryFilter] = useState<string>("");

  const fetchData = async () => {
    try {
      const [sumRes, donRes, expRes] = await Promise.all([
        fetch(`/api/workspaces/${slug}/finance/summary`),
        fetch(`/api/workspaces/${slug}/donations${donationStatusFilter ? `?status=${donationStatusFilter}` : ""}`),
        fetch(`/api/workspaces/${slug}/expenses${expenseCategoryFilter ? `?category=${expenseCategoryFilter}` : ""}`),
      ]);

      if (sumRes.ok) {
        const sumData = await sumRes.json();
        if (sumData.success) setSummary(sumData.data);
      }

      if (donRes.ok) {
        const donData = await donRes.json();
        if (donData.success) setDonations(donData.data.donations);
      }

      if (expRes.ok) {
        const expData = await expRes.json();
        if (expData.success) setExpenses(expData.data.expenses);
      }
    } catch (err) {
      console.error("Failed to load finance data:", err);
      setMessage({ text: "Failed to load financial records", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    if (slug) {
      Promise.all([
        fetch(`/api/workspaces/${slug}/finance/summary`),
        fetch(`/api/workspaces/${slug}/donations${donationStatusFilter ? `?status=${donationStatusFilter}` : ""}`),
        fetch(`/api/workspaces/${slug}/expenses${expenseCategoryFilter ? `?category=${expenseCategoryFilter}` : ""}`),
      ])
        .then(async ([sumRes, donRes, expRes]) => {
          if (ignore) return;
          if (sumRes.ok) {
            const sumData = await sumRes.json();
            if (sumData.success) setSummary(sumData.data);
          }
          if (donRes.ok) {
            const donData = await donRes.json();
            if (donData.success) setDonations(donData.data.donations);
          }
          if (expRes.ok) {
            const expData = await expRes.json();
            if (expData.success) setExpenses(expData.data.expenses);
          }
        })
        .catch((err) => {
          if (!ignore) {
            console.error("Failed to load finance data:", err);
            setMessage({ text: "Failed to load financial records", type: "error" });
          }
        })
        .finally(() => {
          if (!ignore) setLoading(false);
        });
    }
    return () => {
      ignore = true;
    };
  }, [slug, donationStatusFilter, expenseCategoryFilter]);

  const handleVerifyDonation = async (donationId: string) => {
    try {
      setActionLoading(donationId);
      setMessage(null);
      const res = await fetch(`/api/workspaces/${slug}/donations/${donationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "VERIFIED" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to verify donation");
      }
      setMessage({ text: "Donation verified and receipt allocated successfully!", type: "success" });
      fetchData();
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to verify donation", type: "error" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectDonation = async (donationId: string) => {
    if (!confirm("Are you sure you want to mark this donation as REJECTED?")) return;
    try {
      setActionLoading(donationId);
      setMessage(null);
      const res = await fetch(`/api/workspaces/${slug}/donations/${donationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "REJECTED" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to reject donation");
      }
      setMessage({ text: "Donation status updated to REJECTED", type: "success" });
      fetchData();
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to reject donation", type: "error" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleApproveExpense = async (expenseId: string) => {
    try {
      setActionLoading(expenseId);
      setMessage(null);
      const res = await fetch(`/api/workspaces/[slug]/expenses/${expenseId}`.replace("[slug]", slug), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "APPROVED" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to approve expense");
      }
      setMessage({ text: "Expense approved successfully!", type: "success" });
      fetchData();
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to approve expense", type: "error" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectExpense = async (expenseId: string) => {
    if (!confirm("Are you sure you want to REJECT this expense?")) return;
    try {
      setActionLoading(expenseId);
      setMessage(null);
      const res = await fetch(`/api/workspaces/${slug}/expenses/${expenseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "REJECTED" }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to reject expense");
      }
      setMessage({ text: "Expense status updated to REJECTED", type: "success" });
      fetchData();
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : "Failed to reject expense", type: "error" });
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <Link
              href={`/workspaces/${slug}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back to Committee Workspace
            </Link>
            <h1 className="text-2xl font-bold text-maroon-950 sm:text-3xl">
              Finance & Accounts Desk
            </h1>
            <p className="text-xs text-maroon-700 sm:text-sm">
              Donations, digital receipts, verified expenditure, and committee financial reports.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/workspaces/${slug}/finance/donations/new`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-3.5 py-2 text-xs font-semibold text-amber-100 shadow transition-colors hover:bg-maroon-800"
            >
              <PlusCircle size={15} />
              Record Donation
            </Link>
            <Link
              href={`/workspaces/${slug}/finance/expenses/new`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-maroon-300 bg-white px-3.5 py-2 text-xs font-semibold text-maroon-900 shadow-sm transition-colors hover:bg-maroon-50"
            >
              <PlusCircle size={15} />
              Record Expense
            </Link>
            <a
              href={`/api/workspaces/${slug}/finance/export?type=donations`}
              download
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 shadow-sm transition-colors hover:bg-stone-50"
            >
              <Download size={15} />
              Export CSV
            </a>
          </div>
        </div>

        {/* Status Alerts */}
        {message && (
          <div
            className={`rounded-xl p-4 text-xs font-medium ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Loading state indicator */}
        {loading && !summary && (
          <div className="rounded-xl border border-gold-200 bg-amber-50/50 p-4 text-center text-xs text-maroon-800">
            Loading latest financial records...
          </div>
        )}

        {/* Financial KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Verified Collections */}
          <div className="rounded-2xl border border-gold-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-maroon-700">Total Verified Income</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <TrendingUp size={18} />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-maroon-950">
              {summary ? summary.totalVerifiedDonationsFormatted : "₹0.00"}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
              <CheckCircle2 size={12} />
              Verified & receipts issued
            </div>
          </div>

          {/* Approved Expenses */}
          <div className="rounded-2xl border border-gold-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-maroon-700">Approved Expenditure</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <TrendingDown size={18} />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-maroon-950">
              {summary ? summary.totalApprovedExpensesFormatted : "₹0.00"}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[11px] text-rose-700 font-medium">
              <CheckCircle2 size={12} />
              Finalized committee expenses
            </div>
          </div>

          {/* Net Verified Balance */}
          <div className="rounded-2xl border border-gold-300 bg-gradient-to-br from-gold-50/60 to-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-maroon-900">Net Verified Balance</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold-200 text-maroon-900">
                <Scale size={18} />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-maroon-950">
              {summary ? summary.netVerifiedBalanceFormatted : "₹0.00"}
            </div>
            <div className="mt-1 text-[11px] text-maroon-700 font-medium">
              Recorded ledger surplus
            </div>
          </div>

          {/* Pending Verification */}
          <div className="rounded-2xl border border-gold-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-700">Pending Verification</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <Clock size={18} />
              </div>
            </div>
            <div className="mt-3 text-2xl font-bold text-amber-900">
              {summary ? summary.pendingDonationsFormatted : "₹0.00"}
            </div>
            <div className="mt-1 text-[11px] text-amber-600 font-medium">
              Awaiting manager review
            </div>
          </div>
        </div>

        {/* Calculation Policy Notice */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Ledger Balance Disclaimer:</span> The Net Verified Balance represents recorded verified donations minus approved committee expenses tracked within this application. It is not an audited financial statement or bank-reconciled account balance.
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gold-200 space-x-6">
          <button
            onClick={() => setActiveTab("donations")}
            className={`pb-3 text-sm font-bold transition-colors ${
              activeTab === "donations"
                ? "border-b-2 border-maroon-900 text-maroon-950"
                : "text-maroon-600 hover:text-maroon-900"
            }`}
          >
            Donations & Collections ({donations.length})
          </button>
          <button
            onClick={() => setActiveTab("expenses")}
            className={`pb-3 text-sm font-bold transition-colors ${
              activeTab === "expenses"
                ? "border-b-2 border-maroon-900 text-maroon-950"
                : "text-maroon-600 hover:text-maroon-900"
            }`}
          >
            Expenses & Outflows ({expenses.length})
          </button>
          <button
            onClick={() => setActiveTab("breakdown")}
            className={`pb-3 text-sm font-bold transition-colors ${
              activeTab === "breakdown"
                ? "border-b-2 border-maroon-900 text-maroon-950"
                : "text-maroon-600 hover:text-maroon-900"
            }`}
          >
            Financial Analytics & Breakdown
          </button>
        </div>

        {/* TAB 1: DONATIONS */}
        {activeTab === "donations" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Filter size={14} className="text-maroon-600" />
                <span className="text-xs font-semibold text-maroon-800">Status:</span>
                <select
                  value={donationStatusFilter}
                  onChange={(e) => setDonationStatusFilter(e.target.value)}
                  className="rounded-lg border border-gold-200 bg-white px-2.5 py-1 text-xs text-maroon-900 focus:outline-none focus:ring-1 focus:ring-maroon-600"
                >
                  <option value="">All Statuses</option>
                  <option value="PENDING_VERIFICATION">Pending Verification</option>
                  <option value="VERIFIED">Verified</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="REFUNDED">Refunded</option>
                </select>
              </div>

              <span className="text-xs text-maroon-600">
                Showing {donations.length} recorded contribution(s)
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-gold-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-gold-50/70 border-b border-gold-200 text-maroon-900 font-bold">
                  <tr>
                    <th className="px-4 py-3">Receipt / Ref</th>
                    <th className="px-4 py-3">Donor Name</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Purpose</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold-100">
                  {donations.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-maroon-500">
                        No donation records found.
                      </td>
                    </tr>
                  ) : (
                    donations.map((d) => (
                      <tr key={d.id} className="hover:bg-gold-50/30 transition-colors">
                        <td className="px-4 py-3 font-mono font-semibold text-maroon-950">
                          {d.receiptNumber || (
                            <span className="text-stone-400 italic">Unissued</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-medium text-maroon-900">
                          {d.isAnonymous ? (
                            <span className="inline-flex items-center gap-1 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] text-stone-600">
                              Anonymous
                            </span>
                          ) : (
                            d.donorName
                          )}
                        </td>
                        <td className="px-4 py-3 font-bold text-maroon-950">
                          {d.formattedAmount}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-700">
                            {d.paymentMethod}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-maroon-700">{d.purpose}</td>
                        <td className="px-4 py-3 text-maroon-600">
                          {new Date(d.donationDate).toLocaleDateString("en-IN")}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              d.status === "VERIFIED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : d.status === "PENDING_VERIFICATION"
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {d.status === "PENDING_VERIFICATION" && (
                              <>
                                <button
                                  onClick={() => handleVerifyDonation(d.id)}
                                  disabled={actionLoading === d.id}
                                  className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-emerald-600 disabled:opacity-50"
                                >
                                  Verify & Issue
                                </button>
                                <button
                                  onClick={() => handleRejectDonation(d.id)}
                                  disabled={actionLoading === d.id}
                                  className="rounded-lg border border-rose-300 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </>
                            )}

                            {d.receiptNumber && (
                              <Link
                                href={`/workspaces/${slug}/finance/receipts/${d.id}`}
                                className="inline-flex items-center gap-1 rounded-lg border border-gold-300 bg-gold-50 px-2 py-1 text-[11px] font-semibold text-maroon-900 hover:bg-gold-100"
                              >
                                <Receipt size={12} />
                                Receipt
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: EXPENSES */}
        {activeTab === "expenses" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Filter size={14} className="text-maroon-600" />
                <span className="text-xs font-semibold text-maroon-800">Category:</span>
                <select
                  value={expenseCategoryFilter}
                  onChange={(e) => setExpenseCategoryFilter(e.target.value)}
                  className="rounded-lg border border-gold-200 bg-white px-2.5 py-1 text-xs text-maroon-900 focus:outline-none focus:ring-1 focus:ring-maroon-600"
                >
                  <option value="">All Categories</option>
                  <option value="DECORATION">Decoration</option>
                  <option value="PRASAD_AND_FOOD">Prasad & Food</option>
                  <option value="VENUE">Venue</option>
                  <option value="SOUND_AND_LIGHTING">Sound & Lighting</option>
                  <option value="LOGISTICS">Logistics</option>
                  <option value="UTILITIES">Utilities</option>
                  <option value="CLEANING">Cleaning</option>
                  <option value="SECURITY">Security</option>
                  <option value="CULTURAL_PROGRAM">Cultural Program</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <span className="text-xs text-maroon-600">
                Showing {expenses.length} expense record(s)
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-gold-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs">
                <thead className="bg-gold-50/70 border-b border-gold-200 text-maroon-900 font-bold">
                  <tr>
                    <th className="px-4 py-3">Expense Ref</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold-100">
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-maroon-500">
                        No expense records found.
                      </td>
                    </tr>
                  ) : (
                    expenses.map((e) => (
                      <tr key={e.id} className="hover:bg-gold-50/30 transition-colors">
                        <td className="px-4 py-3 font-mono font-semibold text-maroon-950">
                          {e.expenseReference}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                            {e.category.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-maroon-900 max-w-xs truncate">
                          {e.description}
                        </td>
                        <td className="px-4 py-3 font-bold text-rose-900">
                          {e.formattedAmount}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-700">
                            {e.paymentMethod}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-maroon-600">
                          {new Date(e.expenseDate).toLocaleDateString("en-IN")}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              e.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : e.status === "PENDING_APPROVAL"
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-rose-50 text-rose-700 border border-rose-200"
                            }`}
                          >
                            {e.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {e.status === "PENDING_APPROVAL" && (
                              <>
                                <button
                                  onClick={() => handleApproveExpense(e.id)}
                                  disabled={actionLoading === e.id}
                                  className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-emerald-600 disabled:opacity-50"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleRejectExpense(e.id)}
                                  disabled={actionLoading === e.id}
                                  className="rounded-lg border border-rose-300 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: BREAKDOWN & ANALYTICS */}
        {activeTab === "breakdown" && summary && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* By Payment Mode */}
            <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-maroon-950 flex items-center gap-2">
                <IndianRupee size={16} className="text-gold-500" />
                Collections by Payment Method
              </h3>
              <div className="space-y-3">
                {summary.collectionsByPaymentMethod.length === 0 ? (
                  <p className="text-xs text-maroon-500">No verified collections recorded yet.</p>
                ) : (
                  summary.collectionsByPaymentMethod.map((item) => (
                    <div key={item.method} className="flex items-center justify-between border-b border-gold-100 pb-2 text-xs">
                      <span className="font-semibold text-maroon-900">{item.method}</span>
                      <div className="text-right">
                        <span className="font-bold text-maroon-950">{item.formattedAmount}</span>
                        <span className="ml-2 text-[10px] text-maroon-600">({item.count} contributions)</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* By Expense Category */}
            <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-maroon-950 flex items-center gap-2">
                <Layers size={16} className="text-gold-500" />
                Approved Expenses by Category
              </h3>
              <div className="space-y-3">
                {summary.expensesByCategory.length === 0 ? (
                  <p className="text-xs text-maroon-500">No approved expenses recorded yet.</p>
                ) : (
                  summary.expensesByCategory.map((item) => (
                    <div key={item.category} className="flex items-center justify-between border-b border-gold-100 pb-2 text-xs">
                      <span className="font-semibold text-maroon-900">{item.category.replace(/_/g, " ")}</span>
                      <div className="text-right">
                        <span className="font-bold text-rose-900">{item.formattedAmount}</span>
                        <span className="ml-2 text-[10px] text-maroon-600">({item.count} bills)</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
