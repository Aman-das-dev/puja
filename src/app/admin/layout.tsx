import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import {
  ShieldAlert,
  Users,
  Building2,
  FileClock,
  Activity,
  LayoutDashboard,
  ArrowLeft,
} from "lucide-react";

export const dynamic = "force-dynamic";
export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  // Strict server-side SUPER_ADMIN authorization check
  if (user.globalRole !== "SUPER_ADMIN" || user.accountStatus === "SUSPENDED") {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
            <ShieldAlert size={28} />
          </div>
          <h1 className="mt-4 text-xl font-bold text-stone-900">Access Denied</h1>
          <p className="mt-2 text-xs text-stone-600">
            You do not possess the required SUPER_ADMIN permissions to access Platform Administration.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-maroon-800"
            >
              <ArrowLeft size={14} /> Back to Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-100">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-stone-900 text-white shadow-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40">
                <ShieldAlert size={20} />
              </span>
              <div>
                <span className="text-sm font-bold tracking-tight text-white">PujaSphere Platform Administration</span>
                <span className="ml-2 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-500/40">
                  SUPER_ADMIN
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="text-stone-400 hidden sm:inline">Signed in as <strong className="text-stone-200">{user.email}</strong></span>
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-lg border border-stone-700 px-3 py-1.5 text-stone-300 hover:bg-stone-800 hover:text-white transition-colors"
              >
                <ArrowLeft size={13} /> Return to Site
              </Link>
            </div>
          </div>

          {/* Admin Navigation Links */}
          <nav className="flex space-x-1 border-t border-stone-800 py-2 overflow-x-auto text-xs">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-stone-300 hover:bg-stone-800 hover:text-amber-400 transition-colors"
            >
              <LayoutDashboard size={14} />
              Overview
            </Link>
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-stone-300 hover:bg-stone-800 hover:text-amber-400 transition-colors"
            >
              <Users size={14} />
              Users
            </Link>
            <Link
              href="/admin/committees"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-stone-300 hover:bg-stone-800 hover:text-amber-400 transition-colors"
            >
              <Building2 size={14} />
              Committees
            </Link>
            <Link
              href="/admin/audit-logs"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-stone-300 hover:bg-stone-800 hover:text-amber-400 transition-colors"
            >
              <FileClock size={14} />
              Audit Logs
            </Link>
            <Link
              href="/admin/health"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-stone-300 hover:bg-stone-800 hover:text-amber-400 transition-colors"
            >
              <Activity size={14} />
              System Health
            </Link>
          </nav>
        </div>
      </header>

      {/* Admin Content Area */}
      <main className="mx-auto max-w-7xl py-8 px-4 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
