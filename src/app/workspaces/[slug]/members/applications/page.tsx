import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { requireCommitteeAdmin } from "@/lib/auth/committee-auth";
import { listCommitteeApplications } from "@/lib/auth/membership-auth";
import { ApplicationsList } from "@/components/membership/ApplicationsList";
import { ArrowLeft, Users, ShieldCheck } from "lucide-react";

export const instant = false;

interface ApplicationsPageProps {
  params: Promise<{ slug: string }>;
}

export default async function CommitteeApplicationsPage({
  params,
}: ApplicationsPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { slug } = await params;

  let committee;
  try {
    const authContext = await requireCommitteeAdmin(slug);
    committee = authContext.committee;
  } catch {
    // Non-admin or non-member is rejected
    redirect(`/workspaces/${slug}`);
  }

  const applications = await listCommitteeApplications(user, slug);

  return (
    <main className="min-h-screen bg-sand-50 py-10 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href={`/workspaces/${committee.slug}`}
              className="inline-flex items-center gap-1.5 text-xs text-maroon-900 hover:text-maroon-700 font-semibold mb-2 transition"
            >
              <ArrowLeft className="w-4 h-4" /> Back to {committee.name}
            </Link>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <h1 className="text-2xl font-serif font-black text-maroon-950">
                Membership Applications
              </h1>
            </div>
            <p className="text-xs text-stone-600 mt-1">
              Review and approve community members applying to join {committee.name}. Approved members receive an official membership pass.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/workspaces/${committee.slug}/members`}
              className="px-4 py-2 rounded-xl border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 text-xs font-semibold transition flex items-center gap-1.5 shadow-sm"
            >
              <Users className="w-4 h-4 text-amber-700" /> View Member Roster
            </Link>
          </div>
        </div>

        {/* Applications Review Queue */}
        <ApplicationsList
          committeeSlug={committee.slug}
          initialApplications={applications}
          currentAdminUserId={user.id}
        />
      </div>
    </main>
  );
}
