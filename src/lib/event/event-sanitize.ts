import type { IEvent } from "@/models/Event";
import type { SafeEvent, PublicEvent } from "@/types";

export interface CommitteeMeta {
  name: string;
  slug: string;
}

/**
 * Sanitizes an internal IEvent Mongoose document into a SafeEvent for authorized committee viewers.
 */
export function toSafeEvent(
  event: IEvent,
  committeeMeta?: CommitteeMeta
): SafeEvent {
  return {
    id: event._id.toString(),
    committeeId: event.committeeId.toString(),
    committeeName: committeeMeta?.name,
    committeeSlug: committeeMeta?.slug,
    title: event.title,
    slug: event.slug,
    description: event.description,
    eventType: event.eventType,
    festivalType: event.festivalType,
    customFestivalName: event.customFestivalName,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate.toISOString(),
    timeZone: event.timeZone || "Asia/Kolkata",
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    mapUrl: event.mapUrl,
    coverImageUrl: event.coverImageUrl,
    visibility: event.visibility,
    status: event.status,
    createdBy: event.createdBy.toString(),
    updatedBy: event.updatedBy ? event.updatedBy.toString() : undefined,
    createdAt: event.createdAt.toISOString(),
    updatedAt: event.updatedAt.toISOString(),
  };
}

/**
 * Transforms an eligible public event into a sanitized PublicEvent projection.
 * Never leaks committee IDs, internal user IDs, audit records, or private flags.
 */
export function toPublicEvent(
  event: IEvent,
  committeeMeta: CommitteeMeta
): PublicEvent {
  return {
    id: event._id.toString(),
    title: event.title,
    slug: event.slug,
    description: event.description,
    eventType: event.eventType,
    festivalType: event.festivalType,
    customFestivalName: event.customFestivalName,
    startDate: event.startDate.toISOString(),
    endDate: event.endDate.toISOString(),
    timeZone: event.timeZone || "Asia/Kolkata",
    venueName: event.venueName,
    venueAddress: event.venueAddress,
    mapUrl: event.mapUrl,
    coverImageUrl: event.coverImageUrl,
    status: event.status,
    committeeName: committeeMeta.name,
    committeeSlug: committeeMeta.slug,
  };
}
