"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Sparkles,
  ArrowLeft,
  Plus,
  Trash2,
  CheckCircle,
  AlertCircle,
  ClipboardCheck,
} from "lucide-react";
import {
  ShiftStatusBadge,
  AttendanceStatusBadge,
} from "./VolunteerStatusBadge";
import type {
  SafeShift,
  SafeShiftAssignment,
  SafeShiftAttendance,
  SafeUser,
  AttendanceStatus,
} from "@/types";

interface ShiftDetailClientProps {
  workspaceSlug: string;
  shift: SafeShift;
  currentUser: SafeUser;
  isCoordinator: boolean;
  initialAttendance: SafeShiftAttendance[];
  approvedVolunteersList?: Array<{
    id: string;
    name: string;
    email: string;
    phone?: string;
  }>;
}

export function ShiftDetailClient({
  workspaceSlug,
  shift,
  currentUser,
  isCoordinator,
  initialAttendance,
  approvedVolunteersList = [],
}: ShiftDetailClientProps) {
  const router = useRouter();

  const [assigningId, setAssigningId] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);
  const [submittingAssign, setSubmittingAssign] = useState(false);

  // Attendance editing state per volunteer
  const [attendanceRecords, setAttendanceRecords] =
    useState<SafeShiftAttendance[]>(initialAttendance);
  const [markingVolunteerId, setMarkingVolunteerId] = useState<string | null>(
    null
  );
  const [selectedStatus, setSelectedStatus] =
    useState<AttendanceStatus>("PRESENT");
  const [checkInTime, setCheckInTime] = useState("");
  const [checkOutTime, setCheckOutTime] = useState("");
  const [attendanceNotes, setAttendanceNotes] = useState("");
  const [submittingAttendance, setSubmittingAttendance] = useState(false);
  const [attendanceMessage, setAttendanceMessage] = useState<string | null>(null);

  // Date formatting
  const startDate = new Date(shift.startDate);
  const endDate = new Date(shift.endDate);
  const formattedDate = startDate.toLocaleDateString("en-IN", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: shift.timeZone,
  });
  const formattedTime = `${startDate.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: shift.timeZone,
  })} – ${endDate.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: shift.timeZone,
  })} (${shift.timeZone})`;

  // Filter available volunteers who are not yet assigned to this shift
  const assignedIds = shift.assignedVolunteerIds || [];
  const availableVolunteers = approvedVolunteersList.filter(
    (v) => !assignedIds.includes(v.id)
  );

  // Handle Assign Volunteer
  const handleAssignVolunteer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningId) return;

    setSubmittingAssign(true);
    setAssignError(null);

    try {
      const res = await fetch(
        `/api/workspaces/${workspaceSlug}/shifts/${shift.id}/assignments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ volunteerId: assigningId }),
        }
      );

      const data = await res.json();
      if (!res.ok || !data.success) {
        setAssignError(data.message || "Failed to assign volunteer to shift");
        return;
      }

      setAssigningId("");
      router.refresh();
    } catch {
      setAssignError("Network error. Please try again.");
    } finally {
      setSubmittingAssign(false);
    }
  };

  // Handle Unassign Volunteer
  const handleUnassignVolunteer = async (assignmentId: string) => {
    if (!confirm("Are you sure you want to remove this volunteer from the shift?"))
      return;

    try {
      const res = await fetch(
        `/api/workspaces/${workspaceSlug}/shifts/${shift.id}/assignments/${assignmentId}`,
        {
          method: "DELETE",
        }
      );
      if (res.ok) {
        router.refresh();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Mark Attendance
  const handleSaveAttendance = async (volunteerId: string) => {
    setSubmittingAttendance(true);
    setAttendanceMessage(null);

    const existing = attendanceRecords.find((a) => a.volunteerId === volunteerId);

    const payload: Record<string, unknown> = {
      volunteerId,
      attendanceStatus: selectedStatus,
      checkInTime: checkInTime ? new Date(checkInTime).toISOString() : undefined,
      checkOutTime: checkOutTime ? new Date(checkOutTime).toISOString() : undefined,
      notes: attendanceNotes.trim() || undefined,
    };

    try {
      const url = existing
        ? `/api/workspaces/${workspaceSlug}/shifts/${shift.id}/attendance/${existing.id}`
        : `/api/workspaces/${workspaceSlug}/shifts/${shift.id}/attendance`;
      const method = existing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setAttendanceMessage(data.message || "Failed to record attendance");
        return;
      }

      setMarkingVolunteerId(null);
      setAttendanceMessage("Attendance updated successfully!");
      router.refresh();
    } catch {
      setAttendanceMessage("Network error recording attendance.");
    } finally {
      setSubmittingAttendance(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <div>
        <Link
          href={`/workspaces/${workspaceSlug}/volunteers`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
        >
          <ArrowLeft size={14} />
          Back to Shifts & Volunteers
        </Link>
      </div>

      {/* Main Shift Header Card */}
      <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold-100 px-3 py-1 text-xs font-bold text-maroon-900 border border-gold-300">
            <Sparkles size={14} className="text-gold-700" />
            {shift.responsibility}
          </span>
          <ShiftStatusBadge status={shift.status} />
        </div>

        <div>
          <h1 className="text-2xl font-bold text-maroon-950">{shift.title}</h1>
          {shift.eventTitle && (
            <p className="mt-1 text-xs font-medium text-maroon-700">
              Ceremony / Festival: {shift.eventTitle}
            </p>
          )}
        </div>

        <p className="text-xs text-stone-700 leading-relaxed max-w-3xl">
          {shift.description}
        </p>

        {/* Timing and Venue grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 pt-3 border-t border-gold-100 text-xs text-stone-700">
          <div className="flex items-center gap-2.5">
            <Calendar size={16} className="text-maroon-700 shrink-0" />
            <div>
              <p className="font-semibold text-maroon-950">Shift Date</p>
              <p className="text-stone-600">{formattedDate}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Clock size={16} className="text-maroon-700 shrink-0" />
            <div>
              <p className="font-semibold text-maroon-950">Timing</p>
              <p className="text-stone-600">{formattedTime}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <MapPin size={16} className="text-maroon-700 shrink-0" />
            <div>
              <p className="font-semibold text-maroon-950">Location / Venue</p>
              <p className="text-stone-600 truncate">{shift.venue}</p>
            </div>
          </div>
        </div>

        {/* Staffing Capacity Progress */}
        <div className="pt-2">
          <div className="flex items-center justify-between text-xs pb-1.5">
            <span className="font-bold text-maroon-950 flex items-center gap-1.5">
              <Users size={14} className="text-maroon-700" />
              Staffing Capacity: {shift.assignedCount} of {shift.requiredVolunteers} Volunteers Scheduled
            </span>
            <span className="text-stone-500 font-semibold">
              {shift.requiredVolunteers - shift.assignedCount > 0
                ? `${shift.requiredVolunteers - shift.assignedCount} spot(s) remaining`
                : "Shift is Fully Staffed"}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden border border-stone-200">
            <div
              className={`h-full transition-all duration-300 ${
                shift.assignedCount >= shift.requiredVolunteers
                  ? "bg-blue-600"
                  : "bg-emerald-600"
              }`}
              style={{
                width: `${Math.min(
                  100,
                  (shift.assignedCount / shift.requiredVolunteers) * 100
                )}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Staffing Management Section */}
      <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-maroon-950 flex items-center gap-2">
              <Users size={18} className="text-maroon-700" />
              Assigned Volunteers ({shift.assignments?.length || 0})
            </h2>
            <p className="text-xs text-stone-500">
              Devotees confirmed for this shift.
            </p>
          </div>

          {/* Coordinator Assign Action */}
          {isCoordinator && shift.status !== "CANCELLED" && (
            <form
              onSubmit={handleAssignVolunteer}
              className="flex flex-wrap items-center gap-2"
            >
              <select
                value={assigningId}
                onChange={(e) => setAssigningId(e.target.value)}
                disabled={
                  availableVolunteers.length === 0 ||
                  shift.assignedCount >= shift.requiredVolunteers
                }
                className="rounded-xl border border-gold-300 bg-white px-3 py-1.5 text-xs text-stone-900 shadow-sm focus:border-maroon-700 focus:outline-none disabled:opacity-50"
              >
                <option value="">
                  {availableVolunteers.length === 0
                    ? "-- No more available volunteers --"
                    : shift.assignedCount >= shift.requiredVolunteers
                    ? "-- Shift at Full Capacity --"
                    : "-- Select Volunteer to Assign --"}
                </option>
                {availableVolunteers.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.email})
                  </option>
                ))}
              </select>

              <button
                type="submit"
                disabled={
                  !assigningId ||
                  submittingAssign ||
                  shift.assignedCount >= shift.requiredVolunteers
                }
                className="inline-flex items-center gap-1 rounded-xl bg-maroon-900 px-3.5 py-1.5 text-xs font-bold text-amber-100 shadow transition-colors hover:bg-maroon-800 disabled:opacity-50"
              >
                <Plus size={13} />
                {submittingAssign ? "Assigning..." : "Assign Volunteer"}
              </button>
            </form>
          )}
        </div>

        {assignError && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-800">
            <AlertCircle size={15} className="shrink-0 text-rose-600" />
            <span>{assignError}</span>
          </div>
        )}

        {/* Assigned Table */}
        {!shift.assignments || shift.assignments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gold-300 bg-gold-50/40 p-8 text-center text-xs text-stone-500">
            No volunteers currently assigned to this shift.
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gold-200">
            <table className="w-full text-left text-xs text-stone-700">
              <thead className="bg-gold-50/70 border-b border-gold-200 text-maroon-950 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-3">Volunteer</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Assigned Date</th>
                  {isCoordinator && (
                    <th className="px-4 py-3 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {shift.assignments.map((asgn) => (
                  <tr key={asgn.id} className="hover:bg-gold-50/30">
                    <td className="px-4 py-3 font-bold text-maroon-950">
                      {asgn.volunteerName || "Volunteer"}
                      {asgn.volunteerId === currentUser.id && (
                        <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          You
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-600">
                      {asgn.volunteerEmail}
                      {asgn.volunteerPhone && ` • ${asgn.volunteerPhone}`}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {new Date(asgn.assignedAt).toLocaleDateString("en-IN")}
                    </td>
                    {isCoordinator && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleUnassignVolunteer(asgn.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 size={12} />
                          Remove
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Attendance Tracking Section */}
      <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-sm space-y-4">
        <div>
          <h2 className="text-base font-bold text-maroon-950 flex items-center gap-2">
            <ClipboardCheck size={18} className="text-maroon-700" />
            Shift Attendance Tracking
          </h2>
          <p className="text-xs text-stone-500">
            {isCoordinator
              ? "Record and verify on-duty presence, check-in, and departure times."
              : "Your verified attendance records for this shift."}
          </p>
        </div>

        {attendanceMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-gold-300 bg-gold-50 p-3 text-xs font-semibold text-maroon-900">
            <CheckCircle size={15} className="text-emerald-600" />
            <span>{attendanceMessage}</span>
          </div>
        )}

        {/* Attendance Table */}
        {!shift.assignments || shift.assignments.length === 0 ? (
          <p className="text-xs text-stone-400 italic">
            Assign volunteers above to track attendance.
          </p>
        ) : (
          <div className="overflow-hidden rounded-xl border border-gold-200">
            <table className="w-full text-left text-xs text-stone-700">
              <thead className="bg-gold-50/70 border-b border-gold-200 text-maroon-950 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-3">Volunteer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Check-In</th>
                  <th className="px-4 py-3">Check-Out</th>
                  <th className="px-4 py-3">Notes</th>
                  {isCoordinator && (
                    <th className="px-4 py-3 text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {shift.assignments.map((asgn) => {
                  const att = attendanceRecords.find(
                    (a) => a.volunteerId === asgn.volunteerId
                  );
                  const isEditingThis =
                    markingVolunteerId === asgn.volunteerId;

                  return (
                    <tr key={asgn.id} className="hover:bg-gold-50/30">
                      <td className="px-4 py-3 font-semibold text-maroon-950">
                        {asgn.volunteerName}
                      </td>
                      <td className="px-4 py-3">
                        {isEditingThis ? (
                          <select
                            value={selectedStatus}
                            onChange={(e) =>
                              setSelectedStatus(e.target.value as any)
                            }
                            className="rounded-lg border border-gold-300 px-2 py-1 text-xs"
                          >
                            <option value="PRESENT">PRESENT</option>
                            <option value="LATE">LATE</option>
                            <option value="ABSENT">ABSENT</option>
                            <option value="EXCUSED">EXCUSED</option>
                            <option value="NOT_MARKED">NOT_MARKED</option>
                          </select>
                        ) : (
                          <AttendanceStatusBadge
                            status={att?.attendanceStatus || "NOT_MARKED"}
                          />
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {isEditingThis ? (
                          <input
                            type="datetime-local"
                            value={checkInTime}
                            onChange={(e) => setCheckInTime(e.target.value)}
                            className="rounded-lg border border-gold-300 px-2 py-1 text-xs"
                          />
                        ) : att?.checkInTime ? (
                          new Date(att.checkInTime).toLocaleTimeString(
                            "en-IN",
                            { hour: "2-digit", minute: "2-digit" }
                          )
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-600">
                        {isEditingThis ? (
                          <input
                            type="datetime-local"
                            value={checkOutTime}
                            onChange={(e) => setCheckOutTime(e.target.value)}
                            className="rounded-lg border border-gold-300 px-2 py-1 text-xs"
                          />
                        ) : att?.checkOutTime ? (
                          new Date(att.checkOutTime).toLocaleTimeString(
                            "en-IN",
                            { hour: "2-digit", minute: "2-digit" }
                          )
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3 text-stone-500 max-w-xs truncate">
                        {isEditingThis ? (
                          <input
                            type="text"
                            placeholder="Optional notes"
                            value={attendanceNotes}
                            onChange={(e) => setAttendanceNotes(e.target.value)}
                            className="w-full rounded-lg border border-gold-300 px-2 py-1 text-xs"
                          />
                        ) : (
                          att?.notes || "—"
                        )}
                      </td>
                      {isCoordinator && (
                        <td className="px-4 py-3 text-right">
                          {isEditingThis ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleSaveAttendance(asgn.volunteerId)
                                }
                                disabled={submittingAttendance}
                                className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white shadow hover:bg-emerald-600"
                              >
                                {submittingAttendance ? "Saving..." : "Save"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setMarkingVolunteerId(null)}
                                className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-bold text-stone-600 hover:bg-stone-50"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setMarkingVolunteerId(asgn.volunteerId);
                                setSelectedStatus(
                                  att?.attendanceStatus || "PRESENT"
                                );
                                setAttendanceNotes(att?.notes || "");
                              }}
                              className="rounded-lg border border-gold-400 bg-white px-2.5 py-1 text-[11px] font-bold text-maroon-900 hover:bg-gold-50"
                            >
                              {att ? "Edit Status" : "Mark Attendance"}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
