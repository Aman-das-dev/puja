import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { requireCommitteeAdmin } from "@/lib/auth/committee-auth";
import { listCommitteeMembers } from "@/lib/auth/membership-auth";
import { MemberRosterTable } from "@/components/membership/MemberRosterTable";
import { ArrowLeft, Users, UserPlus } from "lucide-react";

export const instant = false;

interface MembersPageProps {
  params: Promise<{ slug: string }>;
}

export default async function CommitteeMembersPage({ params }: MembersPageProps) {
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
    redirect(`/workspaces/${slug}`);
  }

  const members = await listCommitteeMembers(user, slug);

  return (
    <main className="min-h-screen bg-sand-50 py-10 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-6">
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
                <Users className="w-5 h-5" />
              </span>
              <h1 className="text-2xl font-serif font-black text-maroon-950">
                Official Member Roster
              </h1>
            </div>
            <p className="text-xs text-stone-600 mt-1">
              Active committee members and issued digital passes for {committee.name}.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={`/workspaces/${committee.slug}/members/applications`}
              className="px-4 py-2 rounded-xl bg-maroon-900 text-amber-100 hover:bg-maroon-800 text-xs font-semibold transition flex items-center gap-1.5 shadow"
            >
              <UserPlus className="w-4 h-4 text-amber-300" /> Review Applications
            </Link>
          </div>
        </div>

        {/* Member Roster Component */}
        <MemberRosterTable committeeSlug={committee.slug} members={members} />
      </div>
    </main>
  );
}
