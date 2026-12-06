"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Users,
  Clock,
  HeartHandshake,
  Plus,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  AlertCircle,
  Sparkles,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";
import { ShiftCard } from "./ShiftCard";
import {
  ShiftStatusBadge,
  ApplicationStatusBadge,
  AttendanceStatusBadge,
} from "./VolunteerStatusBadge";
import type {
  SafeShift,
  SafeVolunteerApplication,
  SafeVolunteerAssignment,
  SafeShiftAttendance,
  SafeUser,
} from "@/types";

interface VolunteerDashboardClientProps {
  workspaceSlug: string;
  currentUser: SafeUser;
  isCoordinator: boolean;
  initialShifts: SafeShift[];
  initialApplications: SafeVolunteerApplication[];
  initialAssignments: SafeVolunteerAssignment[];
  initialAttendance: SafeShiftAttendance[];
  approvedVolunteersList?: Array<{
    id: string;
    name: string;
    email: string;
    phone?: string;
    role: string;
  }>;
}

export function VolunteerDashboardClient({
  workspaceSlug,
  currentUser,
  isCoordinator,
  initialShifts,
  initialApplications,
  initialAssignments,
  initialAttendance,
  approvedVolunteersList = [],
}: VolunteerDashboardClientProps) {
  const router = useRouter();

  // Active view tab
  const [activeTab, setActiveTab] = useState<
    "shifts" | "applications" | "volunteers" | "my-schedule"
  >(isCoordinator ? "shifts" : "my-schedule");

  // Filtering states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [responsibilityFilter, setResponsibilityFilter] = useState("ALL");

  // Review modal state
  const [reviewModalApp, setReviewModalApp] =
    useState<SafeVolunteerApplication | null>(null);
  const [reviewAction, setReviewAction] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const [reviewNote, setReviewNote] = useState("");
  const [processingReview, setProcessingReview] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Assign General Responsibility modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [targetVolunteerId, setTargetVolunteerId] = useState(
    approvedVolunteersList[0]?.id || ""
  );
  const [targetResponsibility, setTargetResponsibility] = useState(
    "Crowd management"
  );
  const [assignmentNotes, setAssignmentNotes] = useState("");
  const [processingAssignment, setProcessingAssignment] = useState(false);

  // Filtered shifts
  const filteredShifts = initialShifts.filter((shift) => {
    if (statusFilter !== "ALL" && shift.status !== statusFilter) return false;
    if (
      responsibilityFilter !== "ALL" &&
      shift.responsibility !== responsibilityFilter
    )
      return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        shift.title.toLowerCase().includes(q) ||
        shift.venue.toLowerCase().includes(q) ||
        shift.responsibility.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // Filtered applications
  const pendingApplications = initialApplications.filter(
    (app) => app.status === "PENDING"
  );

  // Handle Application Review
  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewModalApp) return;

    setProcessingReview(true);
    setActionError(null);

    try {
      const res = await fetch(
        `/api/workspaces/${workspaceSlug}/volunteer-applications/${reviewModalApp.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: reviewAction,
            rejectionReason:
              reviewAction === "REJECTED" ? reviewNote.trim() : undefined,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.message || "Failed to process application");
        return;
      }

      setReviewModalApp(null);
      setReviewNote("");
      router.refresh();
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setProcessingReview(false);
    }
  };

  // Handle Assign Responsibility Submit
  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetVolunteerId) return;

    setProcessingAssignment(true);
    setActionError(null);

    try {
      const res = await fetch(
        `/api/workspaces/${workspaceSlug}/volunteers/assignments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: targetVolunteerId,
            assignedResponsibility: targetResponsibility,
            notes: assignmentNotes.trim() || undefined,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.message || "Failed to assign volunteer");
        return;
      }

      setAssignModalOpen(false);
      setAssignmentNotes("");
      router.refresh();
    } catch {
      setActionError("Network error. Please try again.");
    } finally {
      setProcessingAssignment(false);
    }
  };

  // Handle Withdrawal of Application
  const handleWithdraw = async (appId: string) => {
    if (!confirm("Are you sure you want to withdraw this application?")) return;

    try {
      const res = await fetch(
        `/api/workspaces/${workspaceSlug}/volunteer-applications/${appId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "WITHDRAWN" }),
        }
      );
      if (res.ok) {
        router.refresh();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // My personal application
  const myApplication = initialApplications.find(
    (app) => app.userId === currentUser.id
  );

  // My shifts
  const myShifts = initialShifts.filter((s) =>
    s.assignedVolunteerIds.includes(currentUser.id)
  );

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-maroon-950">
            Volunteer & Shift Operations
          </h1>
          <p className="mt-1 text-xs text-maroon-700">
            Festival staffing, crowd management coordination, and volunteer scheduling.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/workspaces/${workspaceSlug}/volunteers/apply`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gold-400 bg-white px-3.5 py-2 text-xs font-bold text-maroon-900 shadow-sm transition-colors hover:bg-gold-50"
          >
            <HeartHandshake size={14} className="text-maroon-700" />
            Apply to Volunteer
          </Link>
          {isCoordinator && (
            <Link
              href={`/workspaces/${workspaceSlug}/volunteers/shifts/new`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-4 py-2 text-xs font-bold text-amber-100 shadow transition-colors hover:bg-maroon-800"
            >
              <Plus size={14} />
              Schedule Shift
            </Link>
          )}
        </div>
      </div>

      {/* Coordinator Stats Bar */}
      {isCoordinator && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-gold-200 bg-white p-4 shadow-sm">
            <span className="text-[11px] font-semibold text-stone-500 uppercase">
              Open Shifts
            </span>
            <p className="mt-1 text-2xl font-bold text-maroon-950">
              {initialShifts.filter((s) => s.status === "OPEN").length}
            </p>
          </div>
          <div className="rounded-xl border border-gold-200 bg-white p-4 shadow-sm">
            <span className="text-[11px] font-semibold text-stone-500 uppercase">
              Pending Applications
            </span>
            <p className="mt-1 text-2xl font-bold text-amber-700">
              {pendingApplications.length}
            </p>
          </div>
          <div className="rounded-xl border border-gold-200 bg-white p-4 shadow-sm">
            <span className="text-[11px] font-semibold text-stone-500 uppercase">
              Approved Volunteers
            </span>
            <p className="mt-1 text-2xl font-bold text-emerald-800">
              {approvedVolunteersList.length}
            </p>
          </div>
          <div className="rounded-xl border border-gold-200 bg-white p-4 shadow-sm">
            <span className="text-[11px] font-semibold text-stone-500 uppercase">
              General Assignments
            </span>
            <p className="mt-1 text-2xl font-bold text-maroon-900">
              {initialAssignments.filter((a) => a.status === "ACTIVE").length}
            </p>
          </div>
        </div>
      )}

      {/* Tabs navigation */}
      <div className="border-b border-gold-200">
        <nav className="flex space-x-6">
          {isCoordinator ? (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("shifts")}
                className={`flex items-center gap-2 pb-3 text-xs font-bold transition-all border-b-2 ${
                  activeTab === "shifts"
                    ? "border-maroon-900 text-maroon-950"
                    : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                <Calendar size={14} />
                Shift Schedules ({initialShifts.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("applications")}
                className={`flex items-center gap-2 pb-3 text-xs font-bold transition-all border-b-2 ${
                  activeTab === "applications"
                    ? "border-maroon-900 text-maroon-950"
                    : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                <ClipboardList size={14} />
                Applications Queue
                {pendingApplications.length > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                    {pendingApplications.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("volunteers")}
                className={`flex items-center gap-2 pb-3 text-xs font-bold transition-all border-b-2 ${
                  activeTab === "volunteers"
                    ? "border-maroon-900 text-maroon-950"
                    : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                <Users size={14} />
                Volunteer Roster & Roles ({approvedVolunteersList.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("my-schedule")}
                className={`flex items-center gap-2 pb-3 text-xs font-bold transition-all border-b-2 ${
                  activeTab === "my-schedule"
                    ? "border-maroon-900 text-maroon-950"
                    : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                <ShieldCheck size={14} />
                My Volunteer Hub
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("my-schedule")}
                className={`flex items-center gap-2 pb-3 text-xs font-bold transition-all border-b-2 ${
                  activeTab === "my-schedule"
                    ? "border-maroon-900 text-maroon-950"
                    : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                <ShieldCheck size={14} />
                My Volunteer Hub
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("shifts")}
                className={`flex items-center gap-2 pb-3 text-xs font-bold transition-all border-b-2 ${
                  activeTab === "shifts"
                    ? "border-maroon-900 text-maroon-950"
                    : "border-transparent text-stone-500 hover:text-stone-800"
                }`}
              >
                <Calendar size={14} />
                All Committee Shifts ({initialShifts.length})
              </button>
            </>
          )}
        </nav>
      </div>

      {/* TAB 1: SHIFTS */}
      {activeTab === "shifts" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-gold-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
              />
              <input
                type="text"
                placeholder="Search shifts by title, department, or venue..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-stone-50/50 py-2 pl-9 pr-3 text-xs text-stone-800 placeholder-stone-400 focus:border-maroon-700 focus:bg-white focus:outline-none focus:ring-1 focus:ring-maroon-700"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 shadow-sm focus:border-maroon-700 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="OPEN">Open for Staffing</option>
                <option value="FILLED">Fully Staffed</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <select
                value={responsibilityFilter}
                onChange={(e) => setResponsibilityFilter(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 shadow-sm focus:border-maroon-700 focus:outline-none"
              >
                <option value="ALL">All Departments</option>
                <option value="Crowd management">Crowd management</option>
                <option value="Decoration">Decoration</option>
                <option value="Prasad distribution">Prasad distribution</option>
                <option value="Registration desk">Registration desk</option>
                <option value="Queue coordination">Queue coordination</option>
                <option value="Logistics">Logistics</option>
                <option value="Cleanup">Cleanup</option>
                <option value="General assistance">General assistance</option>
              </select>
            </div>
          </div>

          {/* Shifts Grid */}
          {filteredShifts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gold-300 bg-gold-50/50 p-10 text-center">
              <Calendar size={32} className="mx-auto text-maroon-400" />
              <h3 className="mt-2 text-sm font-bold text-maroon-950">
                No shifts found
              </h3>
              <p className="mt-1 text-xs text-stone-500">
                {searchQuery || statusFilter !== "ALL"
                  ? "Try resetting the filters or search query."
                  : "No shifts have been scheduled for this committee yet."}
              </p>
              {isCoordinator && (
                <div className="mt-4">
                  <Link
                    href={`/workspaces/${workspaceSlug}/volunteers/shifts/new`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-4 py-2 text-xs font-bold text-amber-100 shadow transition-colors hover:bg-maroon-800"
                  >
                    <Plus size={14} />
                    Schedule First Shift
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredShifts.map((shift) => (
                <ShiftCard
                  key={shift.id}
                  shift={shift}
                  workspaceSlug={workspaceSlug}
                  isCoordinator={isCoordinator}
                  isAssignedToMe={shift.assignedVolunteerIds.includes(
                    currentUser.id
                  )}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: APPLICATIONS QUEUE (COORDINATOR ONLY) */}
      {activeTab === "applications" && isCoordinator && (
        <div className="space-y-4">
          {actionError && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs font-medium text-rose-800">
              <AlertCircle size={16} className="shrink-0 text-rose-600" />
              <span>{actionError}</span>
            </div>
          )}

          {initialApplications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gold-300 bg-gold-50/50 p-10 text-center">
              <HeartHandshake size={32} className="mx-auto text-maroon-400" />
              <h3 className="mt-2 text-sm font-bold text-maroon-950">
                No applications submitted yet
              </h3>
              <p className="mt-1 text-xs text-stone-500">
                When volunteers submit applications, they will appear here for review.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gold-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-700">
                  <thead className="bg-gold-50/70 border-b border-gold-200 text-maroon-950 font-bold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Applicant</th>
                      <th className="px-4 py-3">Interests</th>
                      <th className="px-4 py-3">Skills / Notes</th>
                      <th className="px-4 py-3">Submitted</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {initialApplications.map((app) => (
                      <tr key={app.id} className="hover:bg-gold-50/30 transition-colors">
                        <td className="px-4 py-3.5">
                          <p className="font-bold text-maroon-950">
                            {app.userName || "Volunteer Devotee"}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {app.userEmail} {app.userPhone && `• ${app.userPhone}`}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {app.areasOfInterest.map((area) => (
                              <span
                                key={area}
                                className="rounded bg-gold-100 px-1.5 py-0.5 text-[10px] font-semibold text-maroon-900 border border-gold-200"
                              >
                                {area}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 max-w-xs">
                          {app.skills && (
                            <p className="text-stone-700 line-clamp-1">
                              <span className="font-semibold text-stone-900">Skills:</span> {app.skills}
                            </p>
                          )}
                          {app.availabilityNotes && (
                            <p className="text-stone-500 line-clamp-1 text-[11px]">
                              {app.availabilityNotes}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-stone-500">
                          {new Date(app.submittedAt).toLocaleDateString("en-IN", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <ApplicationStatusBadge status={app.status} />
                          {app.reviewedByName && (
                            <p className="mt-0.5 text-[10px] text-stone-400">
                              by {app.reviewedByName}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          {app.status === "PENDING" ? (
                            app.userId === currentUser.id ? (
                              <span className="text-[11px] italic text-stone-400">
                                Own application (cannot self-approve)
                              </span>
                            ) : (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewModalApp(app);
                                    setReviewAction("APPROVED");
                                    setReviewNote("");
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm hover:bg-emerald-600 transition-colors"
                                >
                                  <CheckCircle size={12} />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReviewModalApp(app);
                                    setReviewAction("REJECTED");
                                    setReviewNote("");
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50 transition-colors"
                                >
                                  <XCircle size={12} />
                                  Reject
                                </button>
                              </div>
                            )
                          ) : (
                            <span className="text-[11px] font-medium text-stone-400">
                              Decided
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VOLUNTEER ROSTER & ASSIGNMENTS (COORDINATOR ONLY) */}
      {activeTab === "volunteers" && isCoordinator && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-maroon-950">
              General Volunteer Responsibilities
            </h2>
            <button
              type="button"
              onClick={() => setAssignModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-3.5 py-1.5 text-xs font-bold text-amber-100 shadow transition-colors hover:bg-maroon-800"
            >
              <Plus size={13} />
              Assign Responsibility
            </button>
          </div>

          {/* Assignments list */}
          {initialAssignments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gold-300 bg-gold-50/50 p-8 text-center">
              <Users size={32} className="mx-auto text-maroon-400" />
              <h3 className="mt-2 text-sm font-bold text-maroon-950">
                No active general assignments
              </h3>
              <p className="mt-1 text-xs text-stone-500">
                Assign volunteers to festival departments (e.g. Crowd management, Prasad distribution).
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-gold-200 bg-white shadow-sm">
              <table className="w-full text-left text-xs text-stone-700">
                <thead className="bg-gold-50/70 border-b border-gold-200 text-maroon-950 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-4 py-3">Volunteer</th>
                    <th className="px-4 py-3">Assigned Department</th>
                    <th className="px-4 py-3">Assigned By</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {initialAssignments.map((asgn) => (
                    <tr key={asgn.id} className="hover:bg-gold-50/30 transition-colors">
                      <td className="px-4 py-3 font-semibold text-maroon-950">
                        {asgn.userName || "Volunteer"}
                        <p className="text-[11px] font-normal text-stone-500">
                          {asgn.userEmail}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-gold-100 px-2 py-0.5 text-xs font-bold text-maroon-900 border border-gold-300">
                          {asgn.assignedResponsibility}
                        </span>
                        {asgn.notes && (
                          <p className="mt-0.5 text-[11px] text-stone-500">
                            {asgn.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {asgn.assignedByName || "Coordinator"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 border border-emerald-300">
                          {asgn.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Approved Volunteers Directory */}
          <div className="space-y-3 pt-4 border-t border-gold-200">
            <h2 className="text-sm font-bold text-maroon-950">
              Approved Committee Volunteers Directory ({approvedVolunteersList.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {approvedVolunteersList.map((vol) => (
                <div
                  key={vol.id}
                  className="rounded-xl border border-gold-200 bg-white p-3.5 shadow-sm space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <p className="font-bold text-xs text-maroon-950">{vol.name}</p>
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700">
                      {vol.role}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500">{vol.email}</p>
                  {vol.phone && (
                    <p className="text-xs text-stone-500">Phone: {vol.phone}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MY VOLUNTEER HUB (SELF SERVICE) */}
      {activeTab === "my-schedule" && (
        <div className="space-y-6">
          {/* Volunteer Application Banner */}
          <div className="rounded-2xl border border-gold-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-maroon-950 flex items-center gap-2">
              <HeartHandshake size={16} className="text-maroon-700" />
              My Volunteer Application Status
            </h2>
            {myApplication ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl bg-gold-50/50 p-4 border border-gold-200">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-stone-700">
                      Application Status:
                    </span>
                    <ApplicationStatusBadge status={myApplication.status} />
                  </div>
                  <p className="text-xs text-stone-600">
                    Interests: {myApplication.areasOfInterest.join(", ")}
                  </p>
                  {myApplication.rejectionReason && (
                    <p className="text-xs text-rose-700 font-medium">
                      Feedback: {myApplication.rejectionReason}
                    </p>
                  )}
                </div>
                {myApplication.status === "PENDING" && (
                  <button
                    type="button"
                    onClick={() => handleWithdraw(myApplication.id)}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Withdraw Application
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-gold-200 bg-gold-50/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <p className="text-xs text-maroon-800">
                  You haven&apos;t submitted a volunteer application for this committee yet. Join hands to serve devotees during our celebrations!
                </p>
                <Link
                  href={`/workspaces/${workspaceSlug}/volunteers/apply`}
                  className="rounded-xl bg-maroon-900 px-4 py-2 text-xs font-bold text-amber-100 shadow hover:bg-maroon-800 transition-colors whitespace-nowrap"
                >
                  Apply to Volunteer
                </Link>
              </div>
            )}
          </div>

          {/* My Assigned Shifts */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-maroon-950 flex items-center gap-2">
              <Calendar size={16} className="text-maroon-700" />
              My Scheduled Shifts ({myShifts.length})
            </h2>
            {myShifts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gold-300 bg-white p-6 text-center text-xs text-stone-500">
                You have no upcoming shifts assigned at this time.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {myShifts.map((shift) => (
                  <ShiftCard
                    key={shift.id}
                    shift={shift}
                    workspaceSlug={workspaceSlug}
                    isCoordinator={isCoordinator}
                    isAssignedToMe={true}
                  />
                ))}
              </div>
            )}
          </div>

          {/* My General Responsibilities */}
          {initialAssignments.filter((a) => a.userId === currentUser.id).length >
            0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-maroon-950 flex items-center gap-2">
                <Sparkles size={16} className="text-maroon-700" />
                My General Assigned Responsibilities
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {initialAssignments
                  .filter((a) => a.userId === currentUser.id)
                  .map((asgn) => (
                    <div
                      key={asgn.id}
                      className="rounded-xl border border-gold-200 bg-white p-4 shadow-sm space-y-1"
                    >
                      <span className="rounded bg-gold-100 px-2 py-0.5 text-xs font-bold text-maroon-900 border border-gold-300">
                        {asgn.assignedResponsibility}
                      </span>
                      {asgn.notes && (
                        <p className="text-xs text-stone-600 mt-1">{asgn.notes}</p>
                      )}
                      <p className="text-[11px] text-stone-400 pt-1">
                        Assigned on:{" "}
                        {new Date(asgn.assignedAt).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* My Attendance Records */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-maroon-950 flex items-center gap-2">
              <Clock size={16} className="text-maroon-700" />
              My Attendance Records
            </h2>
            {initialAttendance.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gold-300 bg-white p-6 text-center text-xs text-stone-500">
                No attendance records marked yet.
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-gold-200 bg-white shadow-sm">
                <table className="w-full text-left text-xs text-stone-700">
                  <thead className="bg-gold-50/70 border-b border-gold-200 text-maroon-950 font-bold uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="px-4 py-2.5">Shift</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Check-In</th>
                      <th className="px-4 py-2.5">Check-Out</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {initialAttendance.map((att) => (
                      <tr key={att.id}>
                        <td className="px-4 py-3 font-semibold text-maroon-950">
                          {att.shiftTitle || "Shift"}
                        </td>
                        <td className="px-4 py-3">
                          <AttendanceStatusBadge status={att.attendanceStatus} />
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          {att.checkInTime
                            ? new Date(att.checkInTime).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          {att.checkOutTime
                            ? new Date(att.checkOutTime).toLocaleTimeString("en-IN", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewModalApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gold-300 bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-maroon-950">
              {reviewAction === "APPROVED"
                ? "Approve Volunteer Application"
                : "Reject Volunteer Application"}
            </h3>
            <p className="text-xs text-stone-600">
              Applicant: <span className="font-bold text-maroon-900">{reviewModalApp.userName}</span> ({reviewModalApp.userEmail})
            </p>

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              {reviewAction === "REJECTED" && (
                <div>
                  <label className="block text-xs font-bold text-maroon-900">
                    Rejection Reason / Feedback (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Provide a polite explanation to the applicant..."
                    className="mt-1 w-full rounded-xl border border-gold-300 bg-white px-3 py-2 text-xs focus:border-maroon-700 focus:outline-none"
                  />
                </div>
              )}

              {actionError && (
                <p className="text-xs text-rose-600">{actionError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setReviewModalApp(null)}
                  className="rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingReview}
                  className={`rounded-xl px-4 py-1.5 text-xs font-bold text-white shadow transition-colors ${
                    reviewAction === "APPROVED"
                      ? "bg-emerald-700 hover:bg-emerald-600"
                      : "bg-rose-700 hover:bg-rose-600"
                  }`}
                >
                  {processingReview
                    ? "Processing..."
                    : reviewAction === "APPROVED"
                    ? "Confirm Approval"
                    : "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Responsibility Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gold-300 bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-maroon-950">
              Assign General Responsibility
            </h3>

            <form onSubmit={handleAssignSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-maroon-900">
                  Select Volunteer *
                </label>
                <select
                  value={targetVolunteerId}
                  onChange={(e) => setTargetVolunteerId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-gold-300 bg-white px-3 py-2 text-xs focus:border-maroon-700 focus:outline-none"
                >
                  {approvedVolunteersList.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-maroon-900">
                  Department / Responsibility *
                </label>
                <input
                  type="text"
                  value={targetResponsibility}
                  onChange={(e) => setTargetResponsibility(e.target.value)}
                  placeholder="e.g. Prasad distribution, Queue management"
                  className="mt-1 w-full rounded-xl border border-gold-300 bg-white px-3 py-2 text-xs focus:border-maroon-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-maroon-900">
                  Special Notes or Instructions
                </label>
                <textarea
                  rows={2}
                  value={assignmentNotes}
                  onChange={(e) => setAssignmentNotes(e.target.value)}
                  placeholder="Any guidelines, shift leads, or venue instructions..."
                  className="mt-1 w-full rounded-xl border border-gold-300 bg-white px-3 py-2 text-xs focus:border-maroon-700 focus:outline-none"
                />
              </div>

              {actionError && (
                <p className="text-xs text-rose-600">{actionError}</p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingAssignment || !targetVolunteerId}
                  className="rounded-xl bg-maroon-900 px-4 py-1.5 text-xs font-bold text-amber-100 shadow hover:bg-maroon-800 disabled:opacity-50"
                >
                  {processingAssignment ? "Assigning..." : "Assign Responsibility"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
