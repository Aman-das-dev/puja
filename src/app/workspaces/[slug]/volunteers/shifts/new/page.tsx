import { redirect } from "next/navigation";
import Link from "next/link";
import { connectToDatabase } from "@/lib/db";
import { requireVolunteerCoordinator } from "@/lib/auth/volunteer-auth";
import { Event, type IEvent } from "@/models";
import { toSafeEvent } from "@/lib/event/event-sanitize";
import { ShiftForm } from "@/components/volunteers/ShiftForm";
import { ArrowLeft, Calendar } from "lucide-react";
import type { SafeEvent } from "@/types";

export const instant = false;

interface NewShiftPageProps {
  params: Promise<{ slug: string }>;
}

export default async function NewShiftPage({ params }: NewShiftPageProps) {
  const { slug } = await params;

  let authContext;
  try {
    authContext = await requireVolunteerCoordinator(slug);
  } catch {
    redirect(`/workspaces/${slug}/volunteers`);
  }

  const { committee } = authContext;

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
                <Calendar size={20} />
              </span>
              <div>
                <h1 className="text-xl font-bold text-maroon-950">
                  Schedule New Volunteer Shift
                </h1>
                <p className="text-xs text-maroon-700">
                  {committee.name} • Volunteer Coordination
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-stone-600 leading-relaxed">
              Create a staffed time slot for crowd management, prasad distribution, queue control, or general puja assistance.
            </p>
          </div>

          <ShiftForm workspaceSlug={slug} events={safeEvents} />
        </div>
      </div>
    </div>
  );
}
