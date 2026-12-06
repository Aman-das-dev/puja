import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/authorization";
import { getAuthorizedMembership } from "@/lib/auth/membership-auth";
import { generateMembershipCardPdf } from "@/lib/membership/pdf-card";
import { logAuditEvent } from "@/lib/audit/audit-logger";

interface RouteContext {
  params: Promise<{ membershipId: string }>;
}

/**
 * GET: Downloads the official PDF Digital Membership Card.
 * Restricted to the membership owner or an authorized committee admin.
 */
export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required" },
        { status: 401 }
      );
    }

    const { membershipId } = await context.params;
    const { membership, committee, memberUser } = await getAuthorizedMembership(
      user,
      membershipId
    );

    // Non-active memberships cannot receive active digital cards
    if (membership.status !== "ACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: `Cannot download card: Membership is currently ${membership.status.toLowerCase()}`,
        },
        { status: 400 }
      );
    }

    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";
    const userAgent = req.headers.get("user-agent") || undefined;

    // Generate PDF Buffer
    const pdfBuffer = await generateMembershipCardPdf({
      membership,
      committee,
      user: memberUser,
    });

    // Audit log
    await logAuditEvent({
      userId: user.id,
      committeeId: committee._id.toString(),
      action: "MEMBERSHIP_CARD_DOWNLOADED",
      metadata: {
        membershipId,
        membershipNumber: membership.membershipNumber,
        userAgent,
      },
      ipAddress: clientIp,
    });

    const filename = `pujasphere-card-${membership.membershipNumber}.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store, no-cache, must-revalidate",
        "Content-Length": pdfBuffer.length.toString(),
      },
    });
  } catch (error) {
    const status = (error as { statusCode?: number }).statusCode || 500;
    return NextResponse.json(
      { success: false, message: (error as Error).message },
      { status }
    );
  }
}
