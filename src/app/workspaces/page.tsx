import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { listUserWorkspaces } from "@/lib/auth/committee-auth";
import {
  Building2,
  MapPin,
  Plus,
  ArrowRight,
  Shield,
  Layers,
} from "lucide-react";

export const instant = false;

export default async function WorkspacesPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.accountStatus === "PENDING_EMAIL_VERIFICATION" || !user.emailVerifiedAt) {
    redirect("/verify-email");
  }

  const workspaces = await listUserWorkspaces(user.id);

  const roleLabels: Record<string, { label: string; badgeClass: string }> = {
    COMMITTEE_ADMIN: {
      label: "Committee Administrator",
      badgeClass: "bg-maroon-100 text-maroon-800 border-maroon-300",
    },
    FINANCE_MANAGER: {
      label: "Finance Manager",
      badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
    },
    VOLUNTEER_COORDINATOR: {
      label: "Volunteer Coordinator",
      badgeClass: "bg-blue-100 text-blue-800 border-blue-300",
    },
    COMMITTEE_MEMBER: {
      label: "Committee Member",
      badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
    },
    VOLUNTEER: {
      label: "Volunteer",
      badgeClass: "bg-teal-100 text-teal-800 border-teal-300",
    },
    DONOR: {
      label: "Donor Patron",
      badgeClass: "bg-purple-100 text-purple-800 border-purple-300",
    },
  };

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Header banner */}
        <div className="flex flex-col gap-4 rounded-2xl border border-gold-200 bg-white p-6 shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300">
                <Building2 size={20} aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-bold text-maroon-950 sm:text-3xl">
                  Your Committee Workspaces
                </h1>
                <p className="text-xs text-maroon-600 sm:text-sm">
                  Manage festival organizations and committee-specific activities.
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/workspaces/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-700 px-4 py-2.5 text-xs font-semibold text-gold-200 shadow transition-colors hover:bg-maroon-800"
            >
              <Plus size={16} aria-hidden="true" />
              Create Workspace
            </Link>
          </div>
        </div>

        {/* Workspaces List / Grid */}
        {workspaces.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gold-300 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-100 text-maroon-700">
              <Layers size={28} aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-maroon-950">
              No Committee Workspaces Found
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs text-maroon-700 sm:text-sm">
              You are not currently an active member of any Puja Committee workspace.
              Establish a new festival organization to manage committee members, schedules, and operations.
            </p>
            <div className="mt-6">
              <Link
                href="/workspaces/new"
                className="inline-flex items-center gap-2 rounded-xl bg-maroon-700 px-5 py-2.5 text-sm font-semibold text-gold-200 shadow transition-colors hover:bg-maroon-800"
              >
                <Plus size={16} aria-hidden="true" />
                Create Your First Committee Workspace
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {workspaces.map(({ committee, role }) => {
              const roleInfo = roleLabels[role] || {
                label: role,
                badgeClass: "bg-gray-100 text-gray-800 border-gray-300",
              };

              return (
                <div
                  key={committee.id}
                  className="flex flex-col justify-between rounded-2xl border border-gold-200 bg-white p-6 shadow-sm transition-all hover:border-gold-400 hover:shadow-md"
                >
                  <div className="space-y-4">
                    {/* Top Row: Festivals & Role */}
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${roleInfo.badgeClass}`}
                      >
                        <Shield size={10} aria-hidden="true" />
                        {roleInfo.label}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                        {committee.status}
                      </span>
                    </div>

                    {/* Committee Name & Description */}
                    <div>
                      <h3 className="text-lg font-bold text-maroon-950">
                        {committee.name}
                      </h3>
                      {committee.description ? (
                        <p className="mt-1 line-clamp-2 text-xs text-maroon-700">
                          {committee.description}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs italic text-maroon-400">
                          No description provided.
                        </p>
                      )}
                    </div>

                    {/* Festival categories badges */}
                    <div className="flex flex-wrap gap-1.5">
                      {committee.festivalTypes.slice(0, 3).map((f) => (
                        <span
                          key={f}
                          className="rounded-md bg-gold-50 px-2 py-0.5 text-[10px] font-medium text-maroon-800 border border-gold-200"
                        >
                          {f.replace("_", " ")}
                        </span>
                      ))}
                      {committee.festivalTypes.length > 3 && (
                        <span className="rounded-md bg-gold-50 px-2 py-0.5 text-[10px] font-medium text-maroon-800 border border-gold-200">
                          +{committee.festivalTypes.length - 3} more
                        </span>
                      )}
                    </div>

                    {/* Location */}
                    <div className="flex items-center gap-1.5 text-xs text-maroon-600">
                      <MapPin size={13} aria-hidden="true" className="shrink-0 text-maroon-400" />
                      <span>
                        {committee.city}, {committee.state}
                      </span>
                    </div>
                  </div>

                  {/* Open Workspace Action */}
                  <div className="mt-6 border-t border-gold-100 pt-4">
                    <Link
                      href={`/workspaces/${committee.slug}`}
                      className="flex items-center justify-between text-xs font-semibold text-maroon-800 transition-colors hover:text-maroon-950"
                    >
                      <span>Enter Workspace</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
