import PDFDocument from "pdfkit";
import type { IDonation } from "@/models/Donation";
import type { ICommittee } from "@/models/Committee";
import { formatCurrencyPaise } from "@/lib/validation/finance";

export interface GenerateReceiptPdfOptions {
  donation: IDonation;
  committee: ICommittee;
  eventTitle?: string;
  verifierName?: string;
}

/**
 * Generates an official, printable PDF Donation Receipt using PDFKit.
 * Strictly adheres to PujaSphere deep maroon (#6e1f39) and golden (#f0d47d) aesthetic.
 * Complies with Section 80G disclaimer requirements (no unsupported tax claims).
 */
export async function generateDonationReceiptPdf(
  options: GenerateReceiptPdfOptions
): Promise<Buffer> {
  const { donation, committee, eventTitle, verifierName } = options;

  return new Promise((resolve, reject) => {
    // Standard A5 receipt page size: 420 x 595 points
    const doc = new PDFDocument({
      size: "A5",
      margins: { top: 30, bottom: 30, left: 35, right: 35 },
      info: {
        Title: `PujaSphere Donation Receipt - ${donation.receiptNumber || donation._id.toString()}`,
        Author: "PujaSphere Universal Festival Platform",
        Subject: `Donation Receipt for ${donation.donorName}`,
      },
    });

    const buffers: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => buffers.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(buffers)));
    doc.on("error", (err: Error) => reject(err));

    const width = 420;
    const height = 595;

    // Background container
    doc.rect(0, 0, width, height).fill("#fefefe");

    // Outer Border
    doc.rect(15, 15, width - 30, height - 30).lineWidth(1).strokeColor("#e2d8ce").stroke();

    // Inner Accent Border
    doc.rect(18, 18, width - 36, height - 36).lineWidth(0.5).strokeColor("#f0d47d").stroke();

    // Top Header Banner
    doc.rect(18, 18, width - 36, 68).fill("#6e1f39");

    // Golden Header Stripe
    doc.rect(18, 86, width - 36, 3).fill("#f0d47d");

    // Committee Header Text
    doc
      .fillColor("#ffffff")
      .fontSize(16)
      .font("Helvetica-Bold")
      .text(committee.name.toUpperCase(), 30, 28, { width: width - 60, align: "center" });

    const locationText = [committee.city, committee.state].filter(Boolean).join(", ");
    doc
      .fillColor("#f0d47d")
      .fontSize(9)
      .font("Helvetica")
      .text(locationText || "Universal Puja & Festival Platform", 30, 50, { width: width - 60, align: "center" });

    doc
      .fillColor("#e2d8ce")
      .fontSize(8)
      .text(
        [committee.contactEmail, committee.contactPhone].filter(Boolean).join(" | ") || "Official Committee Receipt",
        30,
        66,
        { width: width - 60, align: "center" }
      );

    // Title Section
    doc
      .fillColor("#6e1f39")
      .fontSize(14)
      .font("Helvetica-Bold")
      .text("DONATION RECEIPT", 35, 105, { width: width - 70, align: "center" });

    // Receipt Metadata Badges
    const receiptNo = donation.receiptNumber || `REC-${donation._id.toString().slice(-8).toUpperCase()}`;
    const issueDate = (donation.verifiedAt || donation.donationDate || new Date()).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

    doc.rect(35, 130, width - 70, 32).fill("#fbf9f6");
    doc.rect(35, 130, width - 70, 32).lineWidth(0.5).strokeColor("#e8ded4").stroke();

    doc
      .fillColor("#666666")
      .fontSize(8)
      .font("Helvetica")
      .text("RECEIPT NUMBER", 45, 136)
      .fillColor("#1a1a1a")
      .fontSize(9)
      .font("Helvetica-Bold")
      .text(receiptNo, 45, 147);

    doc
      .fillColor("#666666")
      .fontSize(8)
      .font("Helvetica")
      .text("ISSUE DATE", 180, 136)
      .fillColor("#1a1a1a")
      .fontSize(9)
      .font("Helvetica-Bold")
      .text(issueDate, 180, 147);

    doc
      .fillColor("#666666")
      .fontSize(8)
      .font("Helvetica")
      .text("STATUS", 300, 136)
      .fillColor(donation.status === "VERIFIED" ? "#15803d" : "#b45309")
      .fontSize(9)
      .font("Helvetica-Bold")
      .text(donation.status, 300, 147);

    // Table of Receipt Details
    let currentY = 175;

    const donorDisplayName = donation.isAnonymous ? "Anonymous Donor" : (donation.donorName || "Anonymous Donor");
    const formattedAmount = formatCurrencyPaise(donation.amountPaise, donation.currency);

    const rows: [string, string][] = [
      ["Received With Thanks From:", donorDisplayName],
      ["Donation Amount:", `${formattedAmount} (${donation.currency})`],
      ["Payment Mode:", donation.paymentMethod],
      ["Purpose / Campaign:", donation.purpose || "Puja General Fund"],
    ];

    if (eventTitle) {
      rows.push(["Festival / Event:", eventTitle]);
    }

    if (donation.transactionReference) {
      rows.push(["Payment Reference:", donation.transactionReference]);
    }

    if (verifierName) {
      rows.push(["Verified By:", verifierName]);
    }

    for (const [label, val] of rows) {
      doc.rect(35, currentY, width - 70, 24).fill(currentY % 2 === 0 ? "#ffffff" : "#fdfbfa");
      doc.rect(35, currentY, width - 70, 24).lineWidth(0.5).strokeColor("#f0e8de").stroke();

      doc
        .fillColor("#555555")
        .fontSize(8.5)
        .font("Helvetica-Bold")
        .text(label, 45, currentY + 7, { width: 150 });

      doc
        .fillColor("#111827")
        .fontSize(9)
        .font(label.includes("Amount") ? "Helvetica-Bold" : "Helvetica")
        .text(val, 200, currentY + 7, { width: width - 245 });

      currentY += 24;
    }

    // Amount in Words / Prominent box
    currentY += 15;
    doc.rect(35, currentY, width - 70, 40).fill("#fff7ed");
    doc.rect(35, currentY, width - 70, 40).lineWidth(0.5).strokeColor("#fed7aa").stroke();

    doc
      .fillColor("#9a3412")
      .fontSize(8)
      .font("Helvetica-Bold")
      .text("TOTAL RECORDED CONTRIBUTION", 45, currentY + 8);

    doc
      .fillColor("#6e1f39")
      .fontSize(14)
      .font("Helvetica-Bold")
      .text(formattedAmount, 45, currentY + 20);

    currentY += 55;

    // Legal / Tax Disclaimer box (Strict Phase 7 Compliance: No unsupported 80G tax claim)
    doc.rect(35, currentY, width - 70, 50).fill("#f8fafc");
    doc.rect(35, currentY, width - 70, 50).lineWidth(0.5).strokeColor("#e2e8f0").stroke();

    doc
      .fillColor("#475569")
      .fontSize(7.5)
      .font("Helvetica-Bold")
      .text("NOTICE & STATUTORY DISCLAIMER", 45, currentY + 6);

    doc
      .fillColor("#64748b")
      .fontSize(7)
      .font("Helvetica")
      .text(
        "This receipt formally acknowledges your voluntary contribution towards the religious, cultural, and community activities of this committee. This receipt does NOT qualify for tax deduction under Section 80G of the Income Tax Act unless the committee is separately verified and registered as an exempt charitable trust. No goods or services were provided in exchange for this contribution.",
        45,
        currentY + 18,
        { width: width - 90, lineGap: 1.5 }
      );

    currentY += 65;

    // Signatures
    doc
      .fillColor("#555555")
      .fontSize(8)
      .font("Helvetica")
      .text("Authorized Signatory / Finance Desk", 45, currentY + 20)
      .text("PujaSphere Digital Seal", width - 165, currentY + 20, { align: "right" });

    doc.moveTo(45, currentY + 16).lineTo(180, currentY + 16).lineWidth(0.5).strokeColor("#cccccc").stroke();
    doc.moveTo(width - 165, currentY + 16).lineTo(width - 45, currentY + 16).lineWidth(0.5).strokeColor("#cccccc").stroke();

    // Footer note
    doc
      .fillColor("#999999")
      .fontSize(7)
      .font("Helvetica")
      .text(
        "Generated via PujaSphere Multi-Committee Festival Management Platform | Electronically issued and verified",
        35,
        height - 35,
        { width: width - 70, align: "center" }
      );

    doc.end();
  });
}
