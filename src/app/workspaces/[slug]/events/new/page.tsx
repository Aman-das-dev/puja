import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { requireEventAdmin } from "@/lib/auth/event-auth";
import { EventForm } from "@/components/events/EventForm";
import { ArrowLeft, CalendarPlus } from "lucide-react";

export const instant = false;

interface NewEventPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ date?: string }>;
}

export default async function NewEventPage({
  params,
  searchParams,
}: NewEventPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { slug } = await params;
  const { date } = await searchParams;

  let authContext;
  try {
    authContext = await requireEventAdmin(slug);
  } catch {
    redirect(`/workspaces/${slug}`);
  }

  const { committee } = authContext;

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Navigation Breadcrumb */}
        <Link
          href={`/workspaces/${committee.slug}/events`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:text-maroon-900"
        >
          <ArrowLeft size={14} />
          Back to Events Calendar
        </Link>

        {/* Page Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-br from-maroon-900 to-amber-900 text-gold-300 shadow-sm">
            <CalendarPlus size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-black text-maroon-950">
              Schedule New Ceremony
            </h1>
            <p className="text-xs text-maroon-700">
              Workspace: <span className="font-bold">{committee.name}</span>
            </p>
          </div>
        </div>

        {/* Event Form */}
        <EventForm workspaceSlug={committee.slug} defaultDate={date} />
      </div>
    </div>
  );
}
