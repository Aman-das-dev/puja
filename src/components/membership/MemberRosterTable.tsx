"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, Shield, Calendar, Download, Users, CheckCircle, AlertTriangle } from "lucide-react";
import type { SafeMembership } from "@/types";

interface MemberRosterTableProps {
  committeeSlug: string;
  members: SafeMembership[];
}

export function MemberRosterTable({
  members,
}: MemberRosterTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filteredMembers = members.filter((member) => {
    const matchesSearch =
      (member.userName &&
        member.userName.toLowerCase().includes(searchTerm.toLowerCase())) ||
      member.membershipNumber.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === "ALL" ? true : member.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
      {/* Search & Filter Controls */}
      <div className="p-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3 bg-stone-50/50">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by member name or member ID..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-300 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          />
        </div>

        <div className="flex items-center gap-2">
          {["ALL", "ACTIVE", "SUSPENDED"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                statusFilter === st
                  ? "bg-maroon-900 text-amber-100 shadow"
                  : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Roster Table */}
      {filteredMembers.length === 0 ? (
        <div className="p-12 text-center text-stone-400">
          <Users className="w-10 h-10 mx-auto text-stone-300 mb-2" />
          <h4 className="font-serif font-bold text-stone-700">No members found</h4>
          <p className="text-xs text-stone-400 mt-1">
            {searchTerm || statusFilter !== "ALL"
              ? "Try adjusting your search query or filter."
              : "No approved memberships currently exist in this committee."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-100 text-stone-600 uppercase font-semibold text-[10px] tracking-wider border-b border-stone-200">
              <tr>
                <th className="px-5 py-3">Member Details</th>
                <th className="px-5 py-3">Membership ID</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Issue Date</th>
                <th className="px-5 py-3 text-right">Card Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredMembers.map((member) => (
                <tr key={member.id} className="hover:bg-amber-50/30 transition">
                  {/* Name */}
                  <td className="px-5 py-3.5">
                    <div className="font-bold text-stone-900 text-sm">
                      {member.userName || "Official Member"}
                    </div>
                  </td>

                  {/* ID */}
                  <td className="px-5 py-3.5 font-mono font-bold text-maroon-900">
                    {member.membershipNumber}
                  </td>

                  {/* Role */}
                  <td className="px-5 py-3.5">
                    <span className="inline-flex items-center gap-1 font-medium text-stone-700">
                      <Shield className="w-3.5 h-3.5 text-amber-600" />
                      {member.role.replace(/_/g, " ")}
                    </span>
                  </td>

                  {/* Status */}
                  <td className="px-5 py-3.5">
                    {member.status === "ACTIVE" ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                        <CheckCircle className="w-3 h-3" /> Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                        <AlertTriangle className="w-3 h-3" /> {member.status}
                      </span>
                    )}
                  </td>

                  {/* Issue Date */}
                  <td className="px-5 py-3.5 text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-stone-400" />
                      {new Date(member.issuedAt).toLocaleDateString()}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="px-5 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <a
                        href={`/api/memberships/${member.id}/card`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 text-maroon-900 hover:bg-amber-50 font-semibold transition"
                      >
                        <Download className="w-3.5 h-3.5 text-amber-700" /> PDF Card
                      </a>
                      <Link
                        href={`/verify/membership/${member.id}`}
                        target="_blank"
                        className="px-2.5 py-1.5 rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-100 font-medium transition"
                      >
                        Verify
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
