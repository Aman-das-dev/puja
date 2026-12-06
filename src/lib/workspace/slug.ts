import { Committee } from "../../models/Committee.ts";

/**
 * Converts a raw name into a basic URL-safe slug.
 */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // remove non-word chars except spaces & dashes
    .replace(/[\s_-]+/g, "-")  // collapse whitespace & underscores to single dash
    .replace(/^-+|-+$/g, "");  // trim leading/trailing dashes
}

/**
 * Generates a unique, URL-safe slug for a committee workspace.
 * If the generated base slug already exists, appends an incremental counter or unique suffix.
 */
export async function generateUniqueCommitteeSlug(name: string): Promise<string> {
  const baseSlug = slugify(name) || "puja-committee";

  // Check if baseSlug is available
  const existing = await Committee.findOne({ slug: baseSlug });
  if (!existing) {
    return baseSlug;
  }

  // Find candidate with numeric suffix
  let counter = 1;
  while (counter <= 50) {
    const candidate = `${baseSlug}-${counter}`;
    const collision = await Committee.findOne({ slug: candidate });
    if (!collision) {
      return candidate;
    }
    counter++;
  }

  // Fallback to random suffix if 50 collisions occur
  const randomSuffix = Math.random().toString(36).substring(2, 6);
  return `${baseSlug}-${randomSuffix}`;
}
