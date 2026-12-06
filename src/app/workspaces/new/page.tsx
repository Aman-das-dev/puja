import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { CreateWorkspaceForm } from "@/components/workspace/CreateWorkspaceForm";
import { Building2, ArrowLeft } from "lucide-react";

export const instant = false;

export default async function NewWorkspacePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.accountStatus === "PENDING_EMAIL_VERIFICATION" || !user.emailVerifiedAt) {
    redirect("/verify-email");
  }

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Navigation breadcrumb */}
        <div>
          <Link
            href="/workspaces"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Back to Workspaces
          </Link>
        </div>

        {/* Card wrapper */}
        <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-md sm:p-8">
          <div className="flex items-center gap-3 border-b border-gold-100 pb-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-maroon-700 text-gold-300 shadow">
              <Building2 size={24} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-maroon-950">
                Create Committee Workspace
              </h1>
              <p className="text-xs text-maroon-600 sm:text-sm">
                Register a new Puja or religious festival management organization.
              </p>
            </div>
          </div>

          <div className="pt-6">
            <CreateWorkspaceForm />
          </div>
        </div>
      </div>
    </div>
  );
}
