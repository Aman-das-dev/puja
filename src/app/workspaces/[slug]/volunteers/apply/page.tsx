import { redirect } from "next/navigation";
import Link from "next/link";
import { connectToDatabase } from "@/lib/db";
import { resolveCommittee } from "@/lib/auth/committee-auth";
import { getCurrentUser } from "@/lib/auth/authorization";
import { Event, type IEvent } from "@/models";
import { toSafeEvent } from "@/lib/event/event-sanitize";
import { VolunteerApplicationForm } from "@/components/volunteers/VolunteerApplicationForm";
import { ArrowLeft, HeartHandshake } from "lucide-react";
import type { SafeEvent } from "@/types";

export const instant = false;

interface ApplyVolunteerPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ eventId?: string }>;
}

export default async function ApplyVolunteerPage({
  params,
  searchParams,
}: ApplyVolunteerPageProps) {
  const user = await getCurrentUser();
  const { slug } = await params;
  const { eventId } = await searchParams;

  if (!user) {
    redirect(`/login?callbackUrl=/workspaces/${slug}/volunteers/apply`);
  }

  const committee = await resolveCommittee(slug);
  if (!committee) {
    redirect("/workspaces");
  }

  await connectToDatabase();

  const events = await Event.find({
    committeeId: committee._id,
    status: { $in: ["PUBLISHED", "DRAFT"] },
  })
    .sort({ startDate: 1 })
    .lean();

  const safeEvents: SafeEvent[] = events.map((e) =>
    toSafeEvent(e as unknown as IEvent, { name: committee.name, slug: committee.slug })
  );

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <Link
            href={`/workspaces/${slug}/volunteers`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
          >
            <ArrowLeft size={14} />
            Back to Volunteer Operations
          </Link>
        </div>

        <div className="rounded-2xl border border-gold-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="border-b border-gold-200 pb-4">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gold-100 text-maroon-900 border border-gold-300">
                <HeartHandshake size={20} />
              </span>
              <div>
                <h1 className="text-xl font-bold text-maroon-950">
                  Volunteer Application
                </h1>
                <p className="text-xs text-maroon-700">
                  {committee.name} • {committee.city}, {committee.state}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-600 leading-relaxed">
              PujaSphere brings devotees together to serve in community festival operations. Please let the committee know where you would like to help and any special skills you bring.
            </p>
          </div>

          <VolunteerApplicationForm
            workspaceSlug={slug}
            events={safeEvents}
            initialEventId={eventId}
          />
        </div>
      </div>
    </div>
  );
}
