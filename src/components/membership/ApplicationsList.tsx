"use client";

import { useState } from "react";
import {
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  User,
  Phone,
  MapPin,
  Calendar,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import type { SafeMembershipApplication } from "@/types";

interface ApplicationsListProps {
  committeeSlug: string;
  initialApplications: SafeMembershipApplication[];
  currentAdminUserId: string;
}

export function ApplicationsList({
  committeeSlug,
  initialApplications,
  currentAdminUserId,
}: ApplicationsListProps) {
  const [applications, setApplications] = useState<SafeMembershipApplication[]>(
    initialApplications
  );
  const [filter, setFilter] = useState<string>("ALL");
  const [reviewingApp, setReviewingApp] =
    useState<SafeMembershipApplication | null>(null);
  const [reviewAction, setReviewAction] = useState<"APPROVE" | "REJECT">("APPROVE");
  const [reviewNote, setReviewNote] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredApps = applications.filter((app) => {
    if (filter === "ALL") return true;
    return app.status === filter;
  });

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewingApp) return;

    setIsLoading(true);
    setActionError(null);

    try {
      const res = await fetch(
        `/api/workspaces/${committeeSlug}/membership-applications/${reviewingApp.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: reviewAction,
            reviewNote: reviewNote || undefined,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setActionError(data.message || "Failed to complete review action");
        return;
      }

      // Update local state
      setApplications((prev) =>
        prev.map((a) =>
          a.id === reviewingApp.id ? data.data.application : a
        )
      );

      setReviewingApp(null);
      setReviewNote("");
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            <Clock className="w-3.5 h-3.5" /> Pending Review
          </span>
        );
      case "APPROVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            <CheckCircle className="w-3.5 h-3.5" /> Approved
          </span>
        );
      case "REJECTED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
            <XCircle className="w-3.5 h-3.5" /> Rejected
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-stone-200 shadow-sm">
        <div className="flex gap-2">
          {["ALL", "PENDING", "APPROVED", "REJECTED"].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                filter === tab
                  ? "bg-maroon-900 text-amber-100 shadow"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              {tab === "ALL" ? "All Applications" : tab}
            </button>
          ))}
        </div>
        <div className="text-xs text-stone-500 font-medium">
          Showing {filteredApps.length} of {applications.length} applications
        </div>
      </div>

      {/* Applications Cards List */}
      {filteredApps.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 text-center text-stone-500">
          <Clock className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <h4 className="text-lg font-serif font-bold text-stone-700">No applications found</h4>
          <p className="text-xs text-stone-400 mt-1">
            {filter === "ALL"
              ? "No membership applications have been submitted to this committee yet."
              : `No applications with status "${filter}".`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredApps.map((app) => {
            const isSelf = app.userId === currentAdminUserId;

            return (
              <div
                key={app.id}
                className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm hover:shadow-md transition space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-lg font-bold text-maroon-950 font-serif">
                        {app.fullName}
                      </h4>
                      {getStatusBadge(app.status)}
                    </div>
                    <span className="text-xs font-mono text-stone-500 mt-0.5 block">
                      Ref: {app.applicationNumber}
                    </span>
                  </div>

                  {app.status === "PENDING" && (
                    <div className="flex items-center gap-2">
                      {isSelf ? (
                        <span className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5" /> Self-Application (Cannot Review)
                        </span>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setReviewingApp(app);
                              setReviewAction("APPROVE");
                              setReviewNote("");
                              setActionError(null);
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition flex items-center gap-1 shadow-sm"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => {
                              setReviewingApp(app);
                              setReviewAction("REJECT");
                              setReviewNote("");
                              setActionError(null);
                            }}
                            className="px-3.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition flex items-center gap-1 shadow-sm"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-stone-600 bg-stone-50/70 p-3.5 rounded-xl border border-stone-100">
                  {app.userEmail && (
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      <span className="truncate">{app.userEmail}</span>
                    </div>
                  )}
                  {app.phone ? (
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      <span>{app.phone}</span>
                    </div>
                  ) : (
                    <div className="text-stone-400 italic">No phone provided</div>
                  )}
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span>Applied: {new Date(app.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                {app.address && (
                  <div className="text-xs text-stone-600 flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-stone-400 mt-0.5 shrink-0" />
                    <span>Address: {app.address}</span>
                  </div>
                )}

                {app.message && (
                  <div className="text-xs text-stone-700 bg-amber-50/50 p-3 rounded-xl border border-amber-100 flex items-start gap-2">
                    <MessageSquare className="w-3.5 h-3.5 text-amber-700 mt-0.5 shrink-0" />
                    <div>
                      <strong className="text-amber-900 block mb-0.5">Applicant Statement:</strong>
                      <p className="italic">{app.message}</p>
                    </div>
                  </div>
                )}

                {app.reviewNote && (
                  <div className="text-xs text-stone-600 bg-stone-100 p-2.5 rounded-lg border border-stone-200">
                    <strong>Review Note:</strong> {app.reviewNote}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Review Modal Dialog */}
      {reviewingApp && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  reviewAction === "APPROVE"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-red-100 text-red-800"
                }`}
              >
                {reviewAction === "APPROVE" ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : (
                  <AlertCircle className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="font-serif font-bold text-lg text-maroon-950">
                  {reviewAction === "APPROVE" ? "Approve Membership" : "Reject Application"}
                </h3>
                <p className="text-xs text-stone-500">Applicant: {reviewingApp.fullName}</p>
              </div>
            </div>

            {actionError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
                {actionError}
              </div>
            )}

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              {reviewAction === "APPROVE" ? (
                <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 leading-relaxed">
                  Approving this application will automatically generate a sequential member ID (e.g. <strong>PREFIX-2026-M-####</strong>), issue a Digital Membership Card with a cryptographic QR code, and assign the <strong>COMMITTEE_MEMBER</strong> role.
                </div>
              ) : (
                <div className="bg-red-50/80 border border-red-200 rounded-xl p-3 text-xs text-red-900 leading-relaxed">
                  Rejecting this application will mark it as rejected. No membership or digital card will be created.
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Reviewer Note <span className="text-stone-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Optional internal feedback or note to the applicant..."
                  className="w-full p-3 rounded-xl border border-stone-300 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => setReviewingApp(null)}
                  className="px-4 py-2 rounded-xl border border-stone-300 text-stone-700 text-xs font-medium hover:bg-stone-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className={`px-5 py-2 rounded-xl text-white text-xs font-semibold transition shadow ${
                    reviewAction === "APPROVE"
                      ? "bg-emerald-700 hover:bg-emerald-800"
                      : "bg-red-600 hover:bg-red-700"
                  } disabled:opacity-60`}
                >
                  {isLoading
                    ? "Processing..."
                    : reviewAction === "APPROVE"
                    ? "Confirm Approval"
                    : "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
