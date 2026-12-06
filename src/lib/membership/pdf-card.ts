import PDFDocument from "pdfkit";
import { generateQrCodeBuffer, getQrVerificationUrl } from "./qr-token";
import type { IMembership } from "@/models/Membership";
import type { ICommittee } from "@/models/Committee";
import type { IUser } from "@/models/User";

export interface GenerateCardPdfOptions {
  membership: IMembership;
  committee: ICommittee;
  user: IUser;
  rawQrToken?: string;
}

/**
 * Generates an elegant, printable PDF Digital Membership Card using PDFKit.
 * Strictly adheres to the PujaSphere deep maroon and gold aesthetic.
 */
export async function generateMembershipCardPdf(
  options: GenerateCardPdfOptions
): Promise<Buffer> {
  const { membership, committee, user, rawQrToken } = options;

  // Build verification URL for QR code
  // If rawQrToken is provided, use it; otherwise use the membership ID fallback
  const verifyUrl = rawQrToken
    ? getQrVerificationUrl(rawQrToken)
    : `${process.env.APP_URL || "http://localhost:3000"}/verify/membership/${membership._id.toString()}`;

  const qrBuffer = await generateQrCodeBuffer(verifyUrl);

  return new Promise((resolve, reject) => {
    // ID-1 / CR80 card size in points: 243 x 153 pt (standard CR80 credit/ID card landscape format)
    // We use a clean presentation card: 360 x 225 pt with 0 margin for crisp borderless aesthetic
    const doc = new PDFDocument({
      size: [380, 240],
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
      info: {
        Title: `PujaSphere Membership Card - ${membership.membershipNumber}`,
        Author: "PujaSphere Universal Festival Platform",
        Subject: `Membership Card for ${user.name}`,
      },
    });

    const buffers: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => buffers.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(buffers)));
    doc.on("error", (err: Error) => reject(err));

    // Background card container
    doc.rect(0, 0, 380, 240).fill("#fefdfb");

    // Header Banner: Deep Maroon (#6e1f39)
    doc.rect(0, 0, 380, 56).fill("#6e1f39");

    // Golden Accent Stripe (#f0d47d)
    doc.rect(0, 56, 380, 4).fill("#f0d47d");

    // Header Text
    doc
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .fontSize(14)
      .text("PujaSphere", 16, 12, { width: 348 });

    doc
      .fillColor("#f5ced6")
      .font("Helvetica")
      .fontSize(9)
      .text(committee.name.toUpperCase(), 16, 32, {
        width: 348,
        ellipsis: true,
      });

    // Left Column: Member Information
    const leftMargin = 16;
    let currentY = 70;

    // Member Name
    doc.fillColor("#71411c").font("Helvetica").fontSize(7).text("MEMBER NAME", leftMargin, currentY);
    currentY += 10;
    doc
      .fillColor("#6e1f39")
      .font("Helvetica-Bold")
      .fontSize(13)
      .text(user.name, leftMargin, currentY, { width: 220, ellipsis: true });
    currentY += 22;

    // Membership Number
    doc.fillColor("#71411c").font("Helvetica").fontSize(7).text("MEMBERSHIP NUMBER", leftMargin, currentY);
    currentY += 10;
    doc
      .fillColor("#9b2547")
      .font("Helvetica-Bold")
      .fontSize(12)
      .text(membership.membershipNumber, leftMargin, currentY);
    currentY += 22;

    // Role & Status Row
    doc.fillColor("#71411c").font("Helvetica").fontSize(7).text("ROLE & STATUS", leftMargin, currentY);
    currentY += 10;
    const roleFormatted = membership.role.replace(/_/g, " ");
    doc
      .fillColor("#4a1526")
      .font("Helvetica")
      .fontSize(9)
      .text(`${roleFormatted} • ${membership.status}`, leftMargin, currentY);
    currentY += 18;

    // Issue Date
    const issuedStr = new Date(membership.issuedAt).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    doc.fillColor("#71411c").font("Helvetica").fontSize(7).text("ISSUED ON", leftMargin, currentY);
    currentY += 10;
    doc.fillColor("#4a1526").font("Helvetica").fontSize(9).text(issuedStr, leftMargin, currentY);

    // Right Column: QR Code & Verification Note
    const qrX = 255;
    const qrY = 72;
    const qrSize = 105;

    // QR container border
    doc
      .rect(qrX - 4, qrY - 4, qrSize + 8, qrSize + 8)
      .fillAndStroke("#ffffff", "#f6e7b0");

    // Embed QR image buffer
    doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

    // Bottom verification notice
    doc
      .fillColor("#71411c")
      .font("Helvetica")
      .fontSize(6.5)
      .text(
        "Scan to verify official membership status. Issued by PujaSphere platform.",
        16,
        224,
        { width: 348, align: "center" }
      );

    // Outer card stroke
    doc.rect(0, 0, 380, 240).stroke("#f6e7b0");

    doc.end();
  });
}
