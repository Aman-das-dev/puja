import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { requireCommitteeAdmin } from "@/lib/auth/committee-auth";
import { WorkspaceSettingsForm } from "@/components/workspace/WorkspaceSettingsForm";
import { toSafeCommittee } from "@/lib/workspace/workspace-sanitize";
import { ArrowLeft, Settings } from "lucide-react";

export const instant = false;

interface SettingsPageProps {
  params: Promise<{ slug: string }>;
}

export default async function WorkspaceSettingsPage({
  params,
}: SettingsPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { slug } = await params;

  let authContext;
  try {
    authContext = await requireCommitteeAdmin(slug);
  } catch {
    // If not a committee admin, redirect to committee workspace
    redirect(`/workspaces/${slug}`);
  }

  const { committee } = authContext;

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <Link
            href={`/workspaces/${committee.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Back to {committee.name}
          </Link>
        </div>

        <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-md sm:p-8">
          <div className="flex items-center gap-3 border-b border-gold-100 pb-6">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-maroon-700 text-gold-300 shadow">
              <Settings size={24} aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-maroon-950">
                Committee Settings
              </h1>
              <p className="text-xs text-maroon-600 sm:text-sm">
                Manage operational configuration for {committee.name}.
              </p>
            </div>
          </div>

          <div className="pt-6">
            <WorkspaceSettingsForm committee={toSafeCommittee(committee)} />
          </div>
        </div>
      </div>
    </div>
  );
}
