import { redirect } from "next/navigation";
import { connectToDatabase } from "@/lib/db";
import { getVolunteerContext } from "@/lib/auth/volunteer-auth";
import {
  Shift,
  ShiftAssignment,
  ShiftAttendance,
  VolunteerApplication,
  VolunteerAssignment,
  CommitteeMembership,
  User,
  type IShift,
  type IShiftAssignment,
  type IShiftAttendance,
  type IVolunteerApplication,
  type IVolunteerAssignment,
} from "@/models";
import {
  toSafeShift,
  toSafeShiftAssignment,
  toSafeVolunteerApplication,
  toSafeVolunteerAssignment,
  toSafeShiftAttendance,
} from "@/lib/volunteer/volunteer-sanitize";
import { VolunteerDashboardClient } from "@/components/volunteers/VolunteerDashboardClient";
import type {
  SafeShift,
  SafeVolunteerApplication,
  SafeVolunteerAssignment,
  SafeShiftAttendance,
} from "@/types";

export const instant = false;

interface VolunteersPageProps {
  params: Promise<{ slug: string }>;
}

export default async function WorkspaceVolunteersPage({
  params,
}: VolunteersPageProps) {
  const { slug } = await params;
  const { user, committee, isCoordinator } = await getVolunteerContext(slug);

  if (!user) {
    redirect(`/login?callbackUrl=/workspaces/${slug}/volunteers`);
  }

  if (!committee) {
    redirect("/workspaces");
  }

  await connectToDatabase();

  // 1. Fetch Shifts
  const rawShifts = await Shift.find({ committeeId: committee._id })
    .sort({ startDate: 1 })
    .lean();

  const shiftIds = rawShifts.map((s) => s._id);
  const rawAssignments = await ShiftAssignment.find({
    shiftId: { $in: shiftIds },
    status: "ASSIGNED",
  }).lean();

  const assignedUserIds = rawAssignments.map((a) => a.volunteerId.toString());
  const creatorIds = rawShifts.map((s) => s.createdBy.toString());
  const allUserIds = Array.from(new Set([...assignedUserIds, ...creatorIds]));

  const users = await User.find(
    { _id: { $in: allUserIds } },
    { name: 1, email: 1, phone: 1 }
  ).lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const assignmentsByShift = new Map<string, typeof rawAssignments>();
  for (const a of rawAssignments) {
    const sId = a.shiftId.toString();
    if (!assignmentsByShift.has(sId)) {
      assignmentsByShift.set(sId, []);
    }
    assignmentsByShift.get(sId)!.push(a);
  }

  const safeShifts: SafeShift[] = rawShifts.map((s) => {
    const c = userMap.get(s.createdBy.toString());
    const shiftAsgns = assignmentsByShift.get(s._id.toString()) || [];
    const safeAsgns = shiftAsgns.map((a) => {
      const u = userMap.get(a.volunteerId.toString());
      return toSafeShiftAssignment(
        a as unknown as IShiftAssignment,
        s.title,
        u?.name,
        u?.email,
        u?.phone
      );
    });

    return toSafeShift(
      s as unknown as IShift,
      committee.name,
      committee.slug,
      undefined,
      c?.name,
      safeAsgns
    );
  });

  // 2. Fetch Applications (Coordinators see all; volunteers see own)
  const appQuery: Record<string, unknown> = { committeeId: committee._id };
  if (!isCoordinator) {
    appQuery.userId = user.id;
  }
  const rawApplications = await VolunteerApplication.find(appQuery)
    .sort({ submittedAt: -1 })
    .lean();

  const appUserIds = rawApplications.map((a) => a.userId.toString());
  const appUsers = await User.find(
    { _id: { $in: appUserIds } },
    { name: 1, email: 1, phone: 1 }
  ).lean();
  const appUserMap = new Map(appUsers.map((u) => [u._id.toString(), u]));

  const safeApplications: SafeVolunteerApplication[] = rawApplications.map(
    (app) => {
      const u = appUserMap.get(app.userId.toString());
      return toSafeVolunteerApplication(
        app as unknown as IVolunteerApplication,
        committee.name,
        committee.slug,
        u?.name,
        u?.email,
        u?.phone
      );
    }
  );

  // 3. Fetch General Assignments
  const asgnQuery: Record<string, unknown> = { committeeId: committee._id };
  if (!isCoordinator) {
    asgnQuery.userId = user.id;
  }
  const rawGenAssignments = await VolunteerAssignment.find(asgnQuery)
    .sort({ assignedAt: -1 })
    .lean();

  const genUserIds = rawGenAssignments.map((a) => a.userId.toString());
  const genUsers = await User.find(
    { _id: { $in: genUserIds } },
    { name: 1, email: 1, phone: 1 }
  ).lean();
  const genUserMap = new Map(genUsers.map((u) => [u._id.toString(), u]));

  const safeAssignments: SafeVolunteerAssignment[] = rawGenAssignments.map(
    (a) => {
      const u = genUserMap.get(a.userId.toString());
      return toSafeVolunteerAssignment(
        a as unknown as IVolunteerAssignment,
        committee.name,
        committee.slug,
        u?.name,
        u?.email,
        u?.phone
      );
    }
  );

  // 4. Fetch Attendance (Coordinators see all, volunteers see own)
  const attQuery: Record<string, unknown> = { committeeId: committee._id };
  if (!isCoordinator) {
    attQuery.volunteerId = user.id;
  }
  const rawAttendance = await ShiftAttendance.find(attQuery)
    .sort({ createdAt: -1 })
    .lean();

  const safeAttendance: SafeShiftAttendance[] = rawAttendance.map((att) => {
    return toSafeShiftAttendance(att as unknown as IShiftAttendance);
  });

  // 5. Approved Committee Volunteers (for coordinator assignment select)
  let approvedVolunteersList: Array<{
    id: string;
    name: string;
    email: string;
    phone?: string;
    role: string;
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
        role: m.role,
      };
    });
  }

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <VolunteerDashboardClient
          workspaceSlug={slug}
          currentUser={user}
          isCoordinator={isCoordinator}
          initialShifts={safeShifts}
          initialApplications={safeApplications}
          initialAssignments={safeAssignments}
          initialAttendance={safeAttendance}
          approvedVolunteersList={approvedVolunteersList}
        />
      </div>
    </div>
  );
}
