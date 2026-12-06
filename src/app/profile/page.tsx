import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/auth/LogoutButton";
import {
  User,
  Shield,
  Key,
  Calendar,
  Layers,
  ArrowLeft,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";

export const instant = false;

export default async function ProfilePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  const isVerified = !!user.emailVerifiedAt;

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-8">
        {/* Top navigation */}
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Dashboard
          </Link>
          <LogoutButton />
        </div>

        {/* Profile Card */}
        <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-md sm:p-10">
          <div className="flex items-center gap-4 border-b border-gold-200/60 pb-6">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-maroon-700 to-maroon-900 text-2xl font-bold text-white shadow-md">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-maroon-950">{user.name}</h1>
              <p className="text-sm text-maroon-600">{user.email}</p>
            </div>
          </div>

          <div className="mt-6 space-y-6">
            {/* Account Information */}
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-maroon-500">
                Account Information
              </h2>
              <dl className="mt-3 divide-y divide-gold-100 text-sm">
                <div className="grid grid-cols-3 py-3">
                  <dt className="flex items-center gap-2 font-medium text-maroon-600">
                    <User size={16} aria-hidden="true" /> Full Name
                  </dt>
                  <dd className="col-span-2 font-semibold text-maroon-950">
                    {user.name}
                  </dd>
                </div>

                <div className="grid grid-cols-3 py-3">
                  <dt className="flex items-center gap-2 font-medium text-maroon-600">
                    <Shield size={16} aria-hidden="true" /> Email Address
                  </dt>
                  <dd className="col-span-2 flex items-center gap-2 text-maroon-950">
                    <span>{user.email}</span>
                    {isVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
                        <CheckCircle size={12} aria-hidden="true" /> Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        <AlertTriangle size={12} aria-hidden="true" /> Unverified
                      </span>
                    )}
                  </dd>
                </div>

                {user.phone && (
                  <div className="grid grid-cols-3 py-3">
                    <dt className="font-medium text-maroon-600">Phone</dt>
                    <dd className="col-span-2 text-maroon-950">{user.phone}</dd>
                  </div>
                )}

                <div className="grid grid-cols-3 py-3">
                  <dt className="flex items-center gap-2 font-medium text-maroon-600">
                    <Layers size={16} aria-hidden="true" /> Category
                  </dt>
                  <dd className="col-span-2 font-semibold text-maroon-900">
                    {user.registrationCategory}
                  </dd>
                </div>

                <div className="grid grid-cols-3 py-3">
                  <dt className="flex items-center gap-2 font-medium text-maroon-600">
                    <Key size={16} aria-hidden="true" /> Role
                  </dt>
                  <dd className="col-span-2 text-maroon-900 font-mono text-xs">
                    {user.globalRole}
                  </dd>
                </div>

                <div className="grid grid-cols-3 py-3">
                  <dt className="flex items-center gap-2 font-medium text-maroon-600">
                    <Calendar size={16} aria-hidden="true" /> Member Since
                  </dt>
                  <dd className="col-span-2 text-maroon-800">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Security Actions */}
            <div className="rounded-xl border border-gold-200 bg-gold-50/40 p-4">
              <h3 className="text-sm font-semibold text-maroon-900">
                Security &amp; Credentials
              </h3>
              <p className="mt-1 text-xs text-maroon-600">
                To update your password, use the password recovery workflow or contact your committee administrator.
              </p>
              <div className="mt-3">
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-maroon-700 underline hover:text-maroon-900"
                >
                  Request Password Reset Link &rarr;
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
