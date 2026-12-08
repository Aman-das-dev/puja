import { redirect, notFound } from "next/navigation";
import { connectToDatabase } from "@/lib/db";
import { getVolunteerContext } from "@/lib/auth/volunteer-auth";
import {
  Shift,
  ShiftAssignment,
  ShiftAttendance,
  CommitteeMembership,
  User,
  Event,
  type IShiftAssignment,
  type IShiftAttendance,
} from "@/models";
import {
  toSafeShift,
  toSafeShiftAssignment,
  toSafeShiftAttendance,
} from "@/lib/volunteer/volunteer-sanitize";
import { ShiftDetailClient } from "@/components/volunteers/ShiftDetailClient";
import type { SafeShift, SafeShiftAttendance } from "@/types";

export const instant = false;

interface ShiftDetailPageProps {
  params: Promise<{ slug: string; shiftId: string }>;
}

export default async function ShiftDetailPage({
  params,
}: ShiftDetailPageProps) {
  const { slug, shiftId } = await params;
  const { user, committee, isCoordinator } = await getVolunteerContext(slug);

  if (!user) {
    redirect(`/login?callbackUrl=/workspaces/${slug}/volunteers/shifts/${shiftId}`);
  }

  if (!committee) {
    redirect("/workspaces");
  }

  await connectToDatabase();

  const shiftDoc = await Shift.findOne({
    _id: shiftId,
    committeeId: committee._id,
  });

  if (!shiftDoc) {
    notFound();
  }

  const [eventDoc, creatorUser, rawAssignments, rawAttendance] = await Promise.all([
    shiftDoc.eventId ? Event.findById(shiftDoc.eventId).lean() : null,
    User.findById(shiftDoc.createdBy).lean(),
    ShiftAssignment.find({ shiftId: shiftDoc._id, status: "ASSIGNED" }).lean(),
    ShiftAttendance.find({ shiftId: shiftDoc._id }).lean(),
  ]);

  const assignedUserIds = rawAssignments.map((a) => a.volunteerId.toString());
  const attUserIds = rawAttendance.map((a) => a.volunteerId.toString());
  const allUserIds = Array.from(new Set([...assignedUserIds, ...attUserIds]));

  const users = await User.find(
    { _id: { $in: allUserIds } },
    { name: 1, email: 1, phone: 1 }
  ).lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const safeAssignments = rawAssignments.map((a) => {
    const u = userMap.get(a.volunteerId.toString());
    return toSafeShiftAssignment(
      a as unknown as IShiftAssignment,
      shiftDoc.title,
      u?.name,
      u?.email,
      u?.phone
    );
  });

  const safeAttendance: SafeShiftAttendance[] = rawAttendance.map((att) => {
    const u = userMap.get(att.volunteerId.toString());
    return toSafeShiftAttendance(
      att as unknown as IShiftAttendance,
      shiftDoc.title,
      u?.name
    );
  });

  const safeShift: SafeShift = toSafeShift(
    shiftDoc,
    committee.name,
    committee.slug,
    eventDoc?.title,
    creatorUser?.name,
    safeAssignments
  );

  // Load approved volunteers in committee for assignment dropdown if coordinator
  let approvedVolunteersList: Array<{
    id: string;
    name: string;
    email: string;
    phone?: string;
  }> = [];

  if (isCoordinator) {
    const memberships = await CommitteeMembership.find({
      committeeId: committee._id,
      status: "ACTIVE",
    }).lean();

    const memUserIds = memberships.map((m) => m.userId.toString());
    const memUsers = await User.find(
      { _id: { $in: memUserIds } },
      { name: 1, email: 1, phone: 1 }
    ).lean();
    const memUserMap = new Map(memUsers.map((u) => [u._id.toString(), u]));

    approvedVolunteersList = memberships.map((m) => {
      const u = memUserMap.get(m.userId.toString());
      return {
        id: m.userId.toString(),
        name: u?.name || "Volunteer",
        email: u?.email || "",
        phone: u?.phone,
      };
    });
  }

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <ShiftDetailClient
          workspaceSlug={slug}
          shift={safeShift}
          currentUser={user}
          isCoordinator={isCoordinator}
          initialAttendance={safeAttendance}
          approvedVolunteersList={approvedVolunteersList}
        />
      </div>
    </div>
  );
}
