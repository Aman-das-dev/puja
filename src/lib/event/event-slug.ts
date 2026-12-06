import { Event } from "../../models/Event.ts";

/**
 * Converts raw title into a URL-friendly slug.
 */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "") // remove non-word chars
    .replace(/[\s_-]+/g, "-")  // collapse whitespaces and underscores to dash
    .replace(/^-+|-+$/g, "");  // trim leading/trailing dashes
}

/**
 * Generates a collision-resistant unique slug for an event.
 * If a slug already exists, appends an incremental counter or random suffix.
 */
export async function generateUniqueEventSlug(
  title: string,
  excludeId?: string
): Promise<string> {
  const base = slugify(title) || "puja-event";

  const filter: Record<string, unknown> = { slug: base };
  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const existing = await Event.findOne(filter);
  if (!existing) {
    return base;
  }

  // Suffix search
  let counter = 1;
  while (counter <= 50) {
    const candidate = `${base}-${counter}`;
    const checkFilter: Record<string, unknown> = { slug: candidate };
    if (excludeId) {
      checkFilter._id = { $ne: excludeId };
    }
    const collision = await Event.findOne(checkFilter);
    if (!collision) {
      return candidate;
    }
    counter++;
  }

  const randomSuffix = Math.random().toString(36).substring(2, 7);
  return `${base}-${randomSuffix}`;
}
