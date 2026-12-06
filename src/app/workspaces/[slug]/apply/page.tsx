import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { resolveCommittee } from "@/lib/auth/committee-auth";
import { CommitteeMembership } from "@/models/CommitteeMembership";
import { MembershipApplication } from "@/models/MembershipApplication";
import { connectToDatabase } from "@/lib/db";
import { ApplyMembershipForm } from "@/components/membership/ApplyMembershipForm";
import { ArrowLeft, Building2, CheckCircle2, Clock } from "lucide-react";

export const instant = false;

interface ApplyPageProps {
  params: Promise<{ slug: string }>;
}

export default async function ApplyMembershipPage({ params }: ApplyPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { slug } = await params;
  const committee = await resolveCommittee(slug);
  if (!committee) {
    redirect("/workspaces");
  }

  await connectToDatabase();

  // Check if user is already an active member
  const activeMembership = await CommitteeMembership.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "ACTIVE",
  });

  if (activeMembership) {
    return (
      <main className="min-h-screen bg-sand-50 py-12 px-4">
        <div className="max-w-lg mx-auto bg-white rounded-2xl p-8 border border-emerald-200 shadow-md text-center">
          <div className="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-3 text-emerald-700">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-serif font-bold text-maroon-950 mb-2">
            Already an Active Member
          </h2>
          <p className="text-xs text-stone-600 mb-6 leading-relaxed">
            You already hold an active membership in <strong>{committee.name}</strong> as a {activeMembership.role.replace(/_/g, " ")}. You do not need to apply again.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href={`/workspaces/${committee.slug}`}
              className="px-4 py-2 rounded-xl border border-stone-300 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition"
            >
              Workspace Overview
            </Link>
            <Link
              href="/memberships"
              className="px-4 py-2 rounded-xl bg-maroon-900 text-amber-100 text-xs font-semibold hover:bg-maroon-800 transition"
            >
              View My Digital Pass
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Check if user already has a pending application
  const pendingApplication = await MembershipApplication.findOne({
    userId: user.id,
    committeeId: committee._id,
    status: "PENDING",
  });

  if (pendingApplication) {
    return (
      <main className="min-h-screen bg-sand-50 py-12 px-4">
        <div className="max-w-lg mx-auto bg-white rounded-2xl p-8 border border-amber-200 shadow-md text-center">
          <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-3 text-amber-800">
            <Clock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-serif font-bold text-maroon-950 mb-2">
            Application Under Review
          </h2>
          <p className="text-xs text-stone-600 mb-4 leading-relaxed">
            You have an active pending application for <strong>{committee.name}</strong>.
          </p>
          <div className="bg-amber-50 rounded-xl p-3 border border-amber-200 font-mono text-sm font-bold text-maroon-900 mb-6">
            Ref: {pendingApplication.applicationNumber}
          </div>
          <p className="text-xs text-stone-500 mb-6">
            Committee administrators will review your application shortly. A notification will be sent upon completion.
          </p>
          <Link
            href={`/workspaces/${committee.slug}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-maroon-900 text-amber-100 text-xs font-semibold hover:bg-maroon-800 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Return to Workspace
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-sand-50 py-12 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <Link
            href={`/workspaces/${committee.slug}`}
            className="inline-flex items-center gap-1.5 text-xs text-maroon-900 hover:text-maroon-700 font-semibold mb-3 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back to {committee.name}
          </Link>

          <div className="flex items-center gap-2 mb-1 text-xs uppercase tracking-wider font-bold text-amber-700">
            <Building2 className="w-4 h-4" /> Committee Membership
          </div>
          <h1 className="text-2xl font-serif font-black text-maroon-950">
            Apply to Join {committee.name}
          </h1>
          <p className="text-xs text-stone-600 mt-1">
            Complete the form below to request official membership. Once approved by committee administrators, you will be issued a Digital Pass with a verified QR code.
          </p>
        </div>

        <ApplyMembershipForm
          committeeSlug={committee.slug}
          committeeName={committee.name}
          defaultFullName={user.name}
          defaultPhone={user.phone || ""}
        />
      </div>
    </main>
  );
}
