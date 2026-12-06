import mongoose from "mongoose";
import { connectToDatabase } from "../db/mongodb.ts";
import { MembershipSequence } from "../../models/MembershipSequence.ts";
import type { ICommittee } from "../../models/Committee.ts";

/**
 * Derives a clean, uppercase 2-4 character prefix from the committee name or slug.
 * Examples:
 * - "Cuttack Durga Puja Samiti" -> "CDP"
 * - "Bhubaneswar Saraswati Puja" -> "BSP"
 * - fallback -> "PUJA"
 */
export function deriveCommitteePrefix(committee: ICommittee): string {
  const words = committee.name
    .replace(/[^\w\s]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    const acronym = words
      .map((w) => w[0].toUpperCase())
      .slice(0, 4)
      .join("");
    if (acronym.length >= 2) return acronym;
  }

  const slugClean = committee.slug.replace(/[^a-zA-Z]/g, "").toUpperCase();
  return (slugClean.slice(0, 3) || "PUJA").padEnd(2, "X");
}

/**
 * Atomically allocates the next sequential membership number for a committee in a given year.
 * Uses atomic MongoDB $inc on the MembershipSequence collection to ensure complete safety
 * under concurrent administrator approval requests.
 *
 * Example Output: "CDP-2026-M-0001"
 */
export async function allocateNextMembershipNumber(
  committee: ICommittee,
  year: number = new Date().getFullYear()
): Promise<string> {
  await connectToDatabase();

  const prefix = deriveCommitteePrefix(committee);

  const seqDoc = await MembershipSequence.findOneAndUpdate(
    {
      committeeId: committee._id,
      year,
    },
    {
      $inc: { seq: 1 },
      $setOnInsert: { prefix },
    },
    {
      upsert: true,
      returnDocument: "after",
    }
  );

  const sequenceNumber = seqDoc.seq.toString().padStart(4, "0");
  return `${prefix}-${year}-M-${sequenceNumber}`;
}

/**
 * Allocates a unique application number for tracking membership requests.
 * Example Output: "APP-2026-0001"
 */
export async function allocateApplicationNumber(
  committeeId: string | mongoose.Types.ObjectId,
  year: number = new Date().getFullYear()
): Promise<string> {
  await connectToDatabase();

  const seqDoc = await MembershipSequence.findOneAndUpdate(
    {
      committeeId,
      year: year + 9000, // Namespace separation for applications
    },
    {
      $inc: { seq: 1 },
      $setOnInsert: { prefix: "APP" },
    },
    {
      upsert: true,
      returnDocument: "after",
    }
  );

  const sequenceNumber = seqDoc.seq.toString().padStart(4, "0");
  return `APP-${year}-${sequenceNumber}`;
}
