import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/auth/LogoutButton";
import {
  Sparkles,
  ShieldCheck,
  UserCheck,
  Clock,
  Mail,
  Phone,
  Calendar,
  Layers,
  ArrowRight,
} from "lucide-react";

export const instant = false;

export default async function DashboardPage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const categoryLabels: Record<string, string> = {
    COMMITTEE_MEMBER: "Committee Member Applicant",
    VOLUNTEER: "Volunteer Applicant",
    DONOR: "Donor",
  };

  const isVerified = !!user.emailVerifiedAt;

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Header banner */}
        <div className="flex flex-col gap-4 rounded-2xl border border-gold-200 bg-white p-6 shadow-md sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300">
                <Sparkles size={20} aria-hidden="true" />
              </span>
              <div>
                <h1 className="text-2xl font-bold text-maroon-950 sm:text-3xl">
                  Namaste, {user.name}
                </h1>
                <p className="text-xs text-maroon-600 sm:text-sm">
                  Welcome to your PujaSphere member dashboard.
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/workspaces"
              className="inline-flex items-center gap-1.5 rounded-lg bg-maroon-700 px-3.5 py-2 text-xs font-semibold text-gold-200 shadow-sm transition-colors hover:bg-maroon-800"
            >
              Workspaces
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <Link
              href="/profile"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gold-300 bg-gold-50 px-3.5 py-2 text-xs font-semibold text-maroon-800 transition-colors hover:bg-gold-100"
            >
              Account Details
            </Link>
            <LogoutButton />
          </div>
        </div>

        {/* Account status grid */}
        <div className="grid gap-6 sm:grid-cols-3">
          {/* Card 1: Registration Category */}
          <div className="rounded-xl border border-gold-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-maroon-500">
                Category
              </span>
              <Layers size={18} className="text-maroon-700" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <span className="inline-block rounded-full bg-maroon-100 px-3 py-1 text-xs font-bold text-maroon-800">
                {categoryLabels[user.registrationCategory] || user.registrationCategory}
              </span>
              <p className="mt-2 text-xs text-maroon-600">
                Registered category for festival engagement.
              </p>
            </div>
          </div>

          {/* Card 2: Email Verification */}
          <div className="rounded-xl border border-gold-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-maroon-500">
                Email Status
              </span>
              <ShieldCheck
                size={18}
                className={isVerified ? "text-green-600" : "text-amber-600"}
                aria-hidden="true"
              />
            </div>
            <div className="mt-3">
              <span
                className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                  isVerified
                    ? "bg-green-100 text-green-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {isVerified ? "Verified" : "Pending Verification"}
              </span>
              <p className="mt-2 text-xs text-maroon-600">
                {isVerified
                  ? "Email confirmed and verified."
                  : "Please verify using link in email."}
              </p>
            </div>
          </div>

          {/* Card 3: Account Status */}
          <div className="rounded-xl border border-gold-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-maroon-500">
                Account
              </span>
              <UserCheck size={18} className="text-maroon-700" aria-hidden="true" />
            </div>
            <div className="mt-3">
              <span className="inline-block rounded-full bg-gold-100 px-3 py-1 text-xs font-bold text-maroon-900">
                {user.accountStatus}
              </span>
              <p className="mt-2 text-xs text-maroon-600">
                Role: {user.globalRole}
              </p>
            </div>
          </div>
        </div>

        {/* User Information Summary */}
        <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="text-lg font-bold text-maroon-950">
            Profile Overview
          </h2>
          <div className="mt-4 grid gap-4 border-t border-gold-200/60 pt-4 sm:grid-cols-2">
            <div className="flex items-center gap-3 text-sm text-maroon-800">
              <Mail size={16} className="text-maroon-500" aria-hidden="true" />
              <span>{user.email}</span>
            </div>
            {user.phone && (
              <div className="flex items-center gap-3 text-sm text-maroon-800">
                <Phone size={16} className="text-maroon-500" aria-hidden="true" />
                <span>{user.phone}</span>
              </div>
            )}
            <div className="flex items-center gap-3 text-sm text-maroon-800">
              <Calendar size={16} className="text-maroon-500" aria-hidden="true" />
              <span>Joined: {new Date(user.createdAt).toLocaleDateString()}</span>
            </div>
            {user.lastLoginAt && (
              <div className="flex items-center gap-3 text-sm text-maroon-800">
                <Clock size={16} className="text-maroon-500" aria-hidden="true" />
                <span>
                  Last login: {new Date(user.lastLoginAt).toLocaleDateString()}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Phase Scope & Roadmap Banner */}
        <div className="rounded-2xl border border-gold-300 bg-gradient-to-br from-gold-50 to-cream-100 p-6 sm:p-8">
          <h3 className="font-bold text-maroon-900">
            Phase 2 Foundation Active
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-maroon-700 sm:text-sm">
            Your secure account and database session are operating on the Phase 2 foundation.
            Multi-committee workspaces, volunteer roster schedules, digital ID cards, and donation processing will become available as subsequent modules are developed.
          </p>
        </div>
      </div>
    </div>
  );
}
