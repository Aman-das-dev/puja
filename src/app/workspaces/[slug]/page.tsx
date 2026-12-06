import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { requireCommitteeMembership } from "@/lib/auth/committee-auth";
import {
  Building2,
  MapPin,
  Mail,
  Phone,
  Shield,
  Settings,
  Users,
  Calendar,
  IndianRupee,
  ArrowLeft,
  Sparkles,
  HeartHandshake,
  BarChart3,
  FileText,
} from "lucide-react";

export const instant = false;

interface WorkspacePageProps {
  params: Promise<{ slug: string }>;
}

export default async function WorkspaceOverviewPage({
  params,
}: WorkspacePageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { slug } = await params;

  let authContext;
  try {
    authContext = await requireCommitteeMembership(slug);
  } catch {
    // If not authorized or not found, redirect to /workspaces
    redirect("/workspaces");
  }

  const { committee, membership } = authContext;
  const isCommitteeAdmin = membership.role === "COMMITTEE_ADMIN";

  const roleLabels: Record<string, string> = {
    COMMITTEE_ADMIN: "Committee Administrator",
    FINANCE_MANAGER: "Finance Manager",
    VOLUNTEER_COORDINATOR: "Volunteer Coordinator",
    COMMITTEE_MEMBER: "Committee Member",
    VOLUNTEER: "Volunteer",
    DONOR: "Donor Patron",
  };

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Breadcrumb navigation */}
        <div className="flex items-center justify-between">
          <Link
            href="/workspaces"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Back to Workspaces
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {isCommitteeAdmin && (
              <>
                <Link
                  href={`/workspaces/${committee.slug}/members`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-white px-3 py-1.5 text-xs font-semibold text-maroon-800 shadow-sm transition-colors hover:bg-gold-50"
                >
                  <Users size={14} aria-hidden="true" />
                  Member Roster
                </Link>
                <Link
                  href={`/workspaces/${committee.slug}/members/applications`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-3 py-1.5 text-xs font-semibold text-amber-100 shadow transition-colors hover:bg-maroon-800"
                >
                  Review Applications
                </Link>
                <Link
                  href={`/workspaces/${committee.slug}/settings`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-sm transition-colors hover:bg-stone-50"
                >
                  <Settings size={14} aria-hidden="true" />
                  Settings
                </Link>
              </>
            )}
            <Link
              href={`/workspaces/${committee.slug}/events`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-gold-50 px-3 py-1.5 text-xs font-semibold text-maroon-900 shadow-sm transition-colors hover:bg-gold-100"
            >
              <Calendar size={14} aria-hidden="true" />
              Events & Calendar
            </Link>
            <Link
              href={`/workspaces/${committee.slug}/volunteers`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-white px-3 py-1.5 text-xs font-semibold text-maroon-900 shadow-sm transition-colors hover:bg-gold-50"
            >
              <HeartHandshake size={14} aria-hidden="true" />
              Volunteers & Shifts
            </Link>
            <Link
              href={`/workspaces/${committee.slug}/finance`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-gold-50 px-3 py-1.5 text-xs font-semibold text-maroon-900 shadow-sm transition-colors hover:bg-gold-100"
            >
              <IndianRupee size={14} aria-hidden="true" />
              Finance & Accounts
            </Link>
            <Link
              href={`/workspaces/${committee.slug}/analytics`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-white px-3 py-1.5 text-xs font-semibold text-maroon-900 shadow-sm transition-colors hover:bg-gold-50"
            >
              <BarChart3 size={14} aria-hidden="true" />
              Analytics
            </Link>
            <Link
              href={`/workspaces/${committee.slug}/reports`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-white px-3 py-1.5 text-xs font-semibold text-maroon-900 shadow-sm transition-colors hover:bg-gold-50"
            >
              <FileText size={14} aria-hidden="true" />
              Reports
            </Link>
            <Link
              href="/memberships"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-maroon-900 shadow-sm transition-colors hover:bg-amber-100"
            >
              My Digital Passes
            </Link>
          </div>
        </div>

        {/* Hero Committee Overview Banner */}
        <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-md sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-maroon-700 text-gold-300 shadow">
                <Building2 size={28} aria-hidden="true" />
              </span>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold text-maroon-950 sm:text-3xl">
                    {committee.name}
                  </h1>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                    {committee.status}
                  </span>
                </div>
                <p className="text-xs text-maroon-700 sm:text-sm">
                  {committee.description || "Puja Committee Management Workspace"}
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-maroon-600">
                  <span className="flex items-center gap-1">
                    <MapPin size={13} className="text-maroon-400" />
                    {committee.city}, {committee.state}, {committee.country}
                  </span>
                  {committee.contactEmail && (
                    <span className="flex items-center gap-1">
                      <Mail size={13} className="text-maroon-400" />
                      {committee.contactEmail}
                    </span>
                  )}
                  {committee.contactPhone && (
                    <span className="flex items-center gap-1">
                      <Phone size={13} className="text-maroon-400" />
                      {committee.contactPhone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* User's Committee Role Badge */}
            <div className="flex shrink-0 items-center gap-2 rounded-xl border border-gold-200 bg-gold-50/60 px-4 py-3 text-xs">
              <Shield className="h-4 w-4 text-maroon-700" aria-hidden="true" />
              <div>
                <p className="text-[10px] uppercase tracking-wider text-maroon-500 font-semibold">Your Role</p>
                <p className="font-bold text-maroon-900">
                  {roleLabels[membership.role] || membership.role}
                </p>
              </div>
            </div>
          </div>

          {/* Festival tags */}
          <div className="mt-6 border-t border-gold-100 pt-4">
            <p className="text-[11px] font-semibold text-maroon-600 uppercase tracking-wider">
              Festivals Organized
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {committee.festivalTypes.map((f) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1 rounded-lg bg-maroon-50 px-2.5 py-1 text-xs font-semibold text-maroon-800 border border-maroon-200/60"
                >
                  <Sparkles size={11} className="text-gold-600" />
                  {f === "CUSTOM" && committee.customFestivalName
                    ? committee.customFestivalName
                    : f.replace("_", " ")}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Phase Roadmap / Modules Overview */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-maroon-950">
              Workspace Functional Modules
            </h2>
            <span className="rounded bg-gold-100 px-2 py-0.5 text-[11px] font-semibold text-maroon-800">
              Multi-Committee Architecture
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Committee Administration */}
            <div className="rounded-xl border border-gold-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300">
                <Settings size={20} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-maroon-950">
                Workspace Settings
              </h3>
              <p className="mt-1 text-xs text-maroon-600">
                Manage festival categories, pandal venue address, and contact lines.
              </p>
              <div className="mt-4">
                <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                  Active (Phase 3)
                </span>
              </div>
            </div>

            {/* Member Approvals & Rosters */}
            <div className="rounded-xl border border-gold-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300">
                <Users size={20} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-maroon-950">
                Member Approvals & Rosters
              </h3>
              <p className="mt-1 text-xs text-maroon-600">
                Review applicant registrations, issue digital passes, and manage rosters.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                  Active (Phase 4)
                </span>
                {isCommitteeAdmin ? (
                  <Link
                    href={`/workspaces/${committee.slug}/members`}
                    className="text-[11px] font-bold text-maroon-900 hover:underline"
                  >
                    View Roster →
                  </Link>
                ) : (
                  <Link
                    href={`/workspaces/${committee.slug}/apply`}
                    className="text-[11px] font-bold text-maroon-900 hover:underline"
                  >
                    Apply Now →
                  </Link>
                )}
              </div>
            </div>

            {/* Puja Event Schedules */}
            <div className="rounded-xl border border-gold-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300">
                <Calendar size={20} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-maroon-950">
                Puja & Event Schedules
              </h3>
              <p className="mt-1 text-xs text-maroon-600">
                Puja ceremony timings, daily schedule, and festival calendar.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                  Active (Phase 5)
                </span>
                <Link
                  href={`/workspaces/${committee.slug}/events`}
                  className="text-[11px] font-bold text-maroon-900 hover:underline"
                >
                  View Schedule →
                </Link>
              </div>
            </div>

            {/* Volunteer & Shift Operations */}
            <div className="rounded-xl border border-gold-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300">
                <HeartHandshake size={20} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-maroon-950">
                Volunteers & Shifts
              </h3>
              <p className="mt-1 text-xs text-maroon-600">
                Shift scheduling, volunteer applications, assignments, and attendance.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                  Active (Phase 6)
                </span>
                <Link
                  href={`/workspaces/${committee.slug}/volunteers`}
                  className="text-[11px] font-bold text-maroon-900 hover:underline"
                >
                  Manage Volunteers →
                </Link>
              </div>
            </div>

            {/* Donation Receipts & Payments */}
            <div className="rounded-xl border border-gold-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300">
                <IndianRupee size={20} />
              </div>
              <h3 className="mt-3 text-sm font-bold text-maroon-950">
                Donations & Chanda
              </h3>
              <p className="mt-1 text-xs text-maroon-600">
                Donation collections, atomic digital receipts, and expense ledger reports.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                  Active (Phase 7)
                </span>
                <Link
                  href={`/workspaces/${committee.slug}/finance`}
                  className="text-[11px] font-bold text-maroon-900 hover:underline"
                >
                  Manage Finances →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
