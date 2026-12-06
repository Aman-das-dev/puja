import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { requireCommitteeMembership } from "@/lib/auth/committee-auth";
import { connectToDatabase } from "@/lib/db";
import { Event } from "@/models/Event";
import { toSafeEvent } from "@/lib/event/event-sanitize";
import { EventsDashboardClient } from "@/components/events/EventsDashboardClient";
import { ArrowLeft, PlusCircle, Users } from "lucide-react";
import type { SafeEvent } from "@/types";

export const instant = false;

interface EventsPageProps {
  params: Promise<{ slug: string }>;
}

export default async function WorkspaceEventsPage({ params }: EventsPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { slug } = await params;

  let authContext;
  try {
    authContext = await requireCommitteeMembership(slug);
  } catch {
    redirect("/workspaces");
  }

  const { committee, membership } = authContext;
  const isManager =
    membership.role === "COMMITTEE_ADMIN" || user.globalRole === "SUPER_ADMIN";

  await connectToDatabase();

  // Load committee events (tenant-isolated query)
  const events = await Event.find({ committeeId: committee._id }).sort({
    startDate: 1,
  });

  const committeeMeta = { name: committee.name, slug: committee.slug };
  const safeEvents: SafeEvent[] = events.map((e) =>
    toSafeEvent(e, committeeMeta)
  );

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Breadcrumb & Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link
            href={`/workspaces/${committee.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
          >
            <ArrowLeft size={14} />
            Back to {committee.name}
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/workspaces/${committee.slug}/members`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-white px-3 py-1.5 text-xs font-semibold text-maroon-800 shadow-xs hover:bg-gold-50"
            >
              <Users size={14} />
              Member Roster
            </Link>
            {isManager && (
              <Link
                href={`/workspaces/${committee.slug}/events/new`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-maroon-900 px-3 py-1.5 text-xs font-semibold text-amber-100 shadow-xs hover:bg-maroon-800"
              >
                <PlusCircle size={14} />
                New Event
              </Link>
            )}
          </div>
        </div>

        {/* Dashboard Component */}
        <EventsDashboardClient
          initialEvents={safeEvents}
          workspaceSlug={committee.slug}
          isManager={isManager}
        />
      </div>
    </div>
  );
}
