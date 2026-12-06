"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Edit3,
  Trash2,
  XCircle,
  ExternalLink,
  AlertTriangle,
} from "lucide-react";
import type { SafeEvent } from "@/types";

interface EventDetailActionsProps {
  event: SafeEvent;
  workspaceSlug: string;
  isManager: boolean;
}

export function EventDetailActions({
  event,
  workspaceSlug,
  isManager,
}: EventDetailActionsProps) {
  const router = useRouter();
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isPubliclyViewable =
    event.visibility === "PUBLIC" &&
    (event.status === "PUBLISHED" ||
      event.status === "CANCELLED" ||
      event.status === "COMPLETED");

  const handleCancelEvent = async () => {
    setIsProcessing(true);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceSlug}/events/${event.id}`,
        {
          method: "DELETE",
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.message || "Failed to cancel event");
        setIsProcessing(false);
        return;
      }
      setShowCancelModal(false);
      router.refresh();
    } catch (err) {
      setActionError((err as Error).message || "A network error occurred.");
      setIsProcessing(false);
    }
  };

  const handleDeletePermanent = async () => {
    setIsProcessing(true);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceSlug}/events/${event.id}?permanent=true`,
        {
          method: "DELETE",
        }
      );
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionError(json.message || "Failed to delete event");
        setIsProcessing(false);
        return;
      }
      setShowDeleteModal(false);
      router.push(`/workspaces/${workspaceSlug}/events`);
      router.refresh();
    } catch (err) {
      setActionError((err as Error).message || "A network error occurred.");
      setIsProcessing(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {isPubliclyViewable && (
          <Link
            href={`/events/${event.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-gold-300 bg-white px-3 py-1.5 text-xs font-semibold text-maroon-800 shadow-xs hover:bg-gold-50"
          >
            <ExternalLink size={14} />
            Public Page
          </Link>
        )}

        {isManager && (
          <>
            <Link
              href={`/workspaces/${workspaceSlug}/events/${event.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-xs hover:bg-stone-50"
            >
              <Edit3 size={14} />
              Edit Ceremony
            </Link>

            {event.status !== "CANCELLED" && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <XCircle size={14} />
                Cancel Event
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Trash2 size={14} />
              Delete
            </button>
          </>
        )}
      </div>

      {/* Cancel Confirmation Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gold-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Cancel this ceremony?
                </h3>
                <p className="mt-1 text-xs text-stone-600">
                  This will mark &quot;{event.title}&quot; as CANCELLED. The schedule and historical audit logs will be preserved.
                </p>
                {actionError && (
                  <p className="mt-2 text-xs font-bold text-rose-600">{actionError}</p>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setShowCancelModal(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                Go Back
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleCancelEvent}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                {isProcessing ? "Processing..." : "Confirm Cancellation"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-gold-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Permanently delete event?
                </h3>
                <p className="mt-1 text-xs text-stone-600">
                  Are you sure you want to permanently delete &quot;{event.title}&quot;? This cannot be undone.
                </p>
                {actionError && (
                  <p className="mt-2 text-xs font-bold text-rose-600">{actionError}</p>
                )}
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setShowDeleteModal(false)}
                className="rounded-xl border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleDeletePermanent}
                className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800"
              >
                {isProcessing ? "Deleting..." : "Permanently Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
