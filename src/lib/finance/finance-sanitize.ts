import type { IDonation } from "@/models/Donation";
import type { IExpense } from "@/models/Expense";
import type { ICommittee } from "@/models/Committee";
import type { SafeDonation, SafeExpense, SafeReceipt } from "@/types";
import { formatCurrencyPaise } from "@/lib/validation/finance";

export function toSafeDonation(
  donation: IDonation,
  committeeName?: string,
  committeeSlug?: string,
  eventTitle?: string,
  recordedByName?: string,
  verifiedByName?: string,
  maskInternalNotes = false
): SafeDonation {
  return {
    id: donation._id.toString(),
    committeeId: donation.committeeId.toString(),
    committeeName,
    committeeSlug,
    eventId: donation.eventId ? donation.eventId.toString() : undefined,
    eventTitle,
    donorUserId: donation.donorUserId ? donation.donorUserId.toString() : undefined,
    donorName: donation.donorName || "Anonymous Donor",
    donorEmail: donation.donorEmail,
    donorPhone: donation.donorPhone,
    isAnonymous: !!donation.isAnonymous,
    amountPaise: donation.amountPaise,
    formattedAmount: formatCurrencyPaise(donation.amountPaise, donation.currency),
    currency: donation.currency || "INR",
    paymentMethod: donation.paymentMethod,
    purpose: donation.purpose || "Puja General Fund",
    donationDate: donation.donationDate ? donation.donationDate.toISOString() : new Date().toISOString(),
    recordedBy: donation.recordedBy.toString(),
    recordedByName,
    status: donation.status,
    verifiedBy: donation.verifiedBy ? donation.verifiedBy.toString() : undefined,
    verifiedByName,
    verifiedAt: donation.verifiedAt ? donation.verifiedAt.toISOString() : null,
    receiptNumber: donation.receiptNumber || null,
    transactionReference: donation.transactionReference || null,
    internalNotes: maskInternalNotes ? undefined : donation.internalNotes,
    createdAt: donation.createdAt ? donation.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: donation.updatedAt ? donation.updatedAt.toISOString() : new Date().toISOString(),
  };
}

export function toSafeExpense(
  expense: IExpense,
  committeeName?: string,
  committeeSlug?: string,
  eventTitle?: string,
  recordedByName?: string,
  approvedByName?: string
): SafeExpense {
  return {
    id: expense._id.toString(),
    committeeId: expense.committeeId.toString(),
    committeeName,
    committeeSlug,
    eventId: expense.eventId ? expense.eventId.toString() : undefined,
    eventTitle,
    expenseReference: expense.expenseReference,
    category: expense.category,
    description: expense.description,
    amountPaise: expense.amountPaise,
    formattedAmount: formatCurrencyPaise(expense.amountPaise, expense.currency),
    currency: expense.currency || "INR",
    paymentMethod: expense.paymentMethod,
    expenseDate: expense.expenseDate ? expense.expenseDate.toISOString() : new Date().toISOString(),
    recordedBy: expense.recordedBy.toString(),
    recordedByName,
    status: expense.status,
    approvedBy: expense.approvedBy ? expense.approvedBy.toString() : undefined,
    approvedByName,
    approvedAt: expense.approvedAt ? expense.approvedAt.toISOString() : null,
    documentReference: expense.documentReference || null,
    internalNotes: expense.internalNotes,
    createdAt: expense.createdAt ? expense.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: expense.updatedAt ? expense.updatedAt.toISOString() : new Date().toISOString(),
  };
}

export function toSafeReceipt(
  donation: IDonation,
  committee: ICommittee,
  eventTitle?: string
): SafeReceipt {
  return {
    id: donation._id.toString(),
    receiptNumber: donation.receiptNumber || `REC-DRAFT-${donation._id.toString().slice(-6).toUpperCase()}`,
    committeeId: committee._id.toString(),
    committeeName: committee.name,
    committeeAddress: [committee.address, committee.city, committee.state].filter(Boolean).join(", "),
    committeeContactEmail: committee.contactEmail,
    committeeContactPhone: committee.contactPhone,
    donationId: donation._id.toString(),
    issueDate: donation.verifiedAt
      ? donation.verifiedAt.toISOString()
      : donation.createdAt.toISOString(),
    donorName: donation.isAnonymous ? "Anonymous Donor" : (donation.donorName || "Anonymous Donor"),
    amountPaise: donation.amountPaise,
    formattedAmount: formatCurrencyPaise(donation.amountPaise, donation.currency),
    currency: donation.currency || "INR",
    paymentMethod: donation.paymentMethod,
    purpose: donation.purpose || "Puja General Fund",
    eventName: eventTitle,
    status: donation.status === "VERIFIED" ? "ISSUED" : "CANCELLED",
    taxDeductible: false,
    taxExemptionNote:
      "This receipt acknowledges your voluntary contribution towards festival management and cultural activities. This contribution does not qualify for Section 80G tax deductions unless official government 80G registration is independently confirmed.",
  };
}

/**
 * Sanitizes cell values to prevent CSV / Spreadsheet Formula Injection (CWE-1236).
 * Any cell starting with =, +, -, @, \t, or \r is prefixed with a single quote (').
 * Double quotes are escaped with standard CSV double-double quotes ("").
 */
export function sanitizeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);

  // Check if string starts with formula triggers
  const formulaTriggers = ["=", "+", "-", "@", "\t", "\r"];
  if (formulaTriggers.some((trigger) => str.startsWith(trigger))) {
    str = `'${str}`;
  }

  // Escape existing double quotes
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

