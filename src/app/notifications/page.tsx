"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Loader2,
  Settings,
  Filter,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import type { SafeNotification, SafeNotificationPreference } from "@/types";

const emptySubscribe = () => () => {};

export default function NotificationsPage() {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [activeTab, setActiveTab] = useState<"all" | "unread" | "preferences">("all");
  const [notifications, setNotifications] = useState<SafeNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Preferences State
  const [preferences, setPreferences] = useState<SafeNotificationPreference | null>(null);
  const [isSavingPrefs, setIsSavingPrefs] = useState<boolean>(false);
  const [prefsSuccess, setPrefsSuccess] = useState<string | null>(null);

  const router = useRouter();

  useEffect(() => {
    let ignore = false;

    async function loadData() {
      if (activeTab === "preferences") {
        try {
          const res = await fetch("/api/notifications/preferences");
          if (!ignore && res.ok) {
            const json = await res.json();
            if (json.success && json.data) {
              const prefData =
                "preferences" in json.data && json.data.preferences
                  ? (json.data.preferences as SafeNotificationPreference)
                  : (json.data as SafeNotificationPreference);
              setPreferences(prefData);
            }
          }
        } catch (err) {
          console.error("Failed to load preferences:", err);
        }
      } else {
        setIsLoading(true);
        setError(null);
        try {
          const url = `/api/notifications?page=${page}&limit=10${activeTab === "unread" ? "&unreadOnly=true" : ""}`;
          const res = await fetch(url);
          if (ignore) return;
          if (res.status === 401) {
            router.push("/login?redirect=/notifications");
            return;
          }
          const json = await res.json();
          if (json.success && json.data) {
            setNotifications(json.data.notifications || []);
            setTotal(json.data.pagination?.total ?? json.data.total ?? 0);
            setPage(json.data.pagination?.page ?? json.data.page ?? 1);
            setTotalPages(json.data.pagination?.totalPages ?? json.data.totalPages ?? 1);
            setUnreadCount(json.data.unreadCount ?? 0);
          } else {
            setError(json.message || "Failed to load notifications");
          }
        } catch {
          if (!ignore) setError("Network error while loading notifications");
        } finally {
          if (!ignore) setIsLoading(false);
        }
      }
    }

    loadData();

    return () => {
      ignore = true;
    };
  }, [activeTab, page, router]);

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const res = await fetch(`/api/notifications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ read: true }),
      });
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, read: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch (err) {
      console.error("Failed to mark as read:", err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const res = await fetch("/api/notifications/mark-all-read", {
        method: "POST",
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        setUnreadCount(0);
      }
    } catch (err) {
      console.error("Failed to mark all as read:", err);
    }
  };

  const handleSavePreferences = async (updated: Partial<SafeNotificationPreference>) => {
    if (!preferences) return;
    setIsSavingPrefs(true);
    setPrefsSuccess(null);
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const prefData =
          "preferences" in json.data && json.data.preferences
            ? (json.data.preferences as SafeNotificationPreference)
            : (json.data as SafeNotificationPreference);
        setPreferences(prefData);
        setPrefsSuccess("Preferences updated successfully.");
      }
    } catch (err) {
      console.error("Failed to save preferences:", err);
    } finally {
      setIsSavingPrefs(false);
    }
  };

  if (!mounted) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-maroon-700" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-gold-200/80 pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-maroon-900 sm:text-3xl">
            Notifications Center
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Stay updated with your festival activities, committee updates, volunteer schedules, and receipts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && activeTab !== "preferences" && (
            <button
              type="button"
              id="page-mark-all-read"
              onClick={handleMarkAllAsRead}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gold-300 bg-white px-3.5 py-2 text-xs font-semibold text-maroon-800 shadow-sm transition hover:bg-gold-50 focus:outline-none focus:ring-2 focus:ring-maroon-500"
            >
              <CheckCheck size={16} />
              <span>Mark all as read</span>
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 flex border-b border-gold-200">
        <button
          type="button"
          onClick={() => {
            setActiveTab("all");
            setPage(1);
          }}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "all"
              ? "border-maroon-700 text-maroon-900"
              : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
          }`}
        >
          <Bell size={16} />
          <span>All</span>
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
            {total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("unread");
            setPage(1);
          }}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "unread"
              ? "border-maroon-700 text-maroon-900"
              : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
          }`}
        >
          <Filter size={16} />
          <span>Unread</span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
              {unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("preferences")}
          className={`flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
            activeTab === "preferences"
              ? "border-maroon-700 text-maroon-900"
              : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
          }`}
        >
          <Settings size={16} />
          <span>Preferences</span>
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "preferences" ? (
        <div className="rounded-xl border border-gold-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2 text-maroon-900">
            <SlidersHorizontal size={20} />
            <h2 className="text-lg font-bold">Notification Preferences</h2>
          </div>
          <p className="mb-6 text-sm text-gray-600">
            Configure which non-essential announcements and schedule updates you receive. Critical security alerts and financial receipts are always delivered.
          </p>

          {prefsSuccess && (
            <div className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800 border border-green-200">
              {prefsSuccess}
            </div>
          )}

          {!preferences ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-maroon-700" />
            </div>
          ) : (
            <div className="space-y-4">
              <label className="flex items-start justify-between gap-4 rounded-lg border border-gold-100 p-4 hover:bg-gold-50/40 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-gray-900">Event Announcements</span>
                  <p className="text-xs text-gray-500">
                    Receive notifications for updates or announcements regarding followed events.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.eventAnnouncements}
                  disabled={isSavingPrefs}
                  onChange={(e) =>
                    handleSavePreferences({ eventAnnouncements: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300 text-maroon-600 focus:ring-maroon-500"
                />
              </label>

              <label className="flex items-start justify-between gap-4 rounded-lg border border-gold-100 p-4 hover:bg-gold-50/40 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-gray-900">Volunteer Schedule Updates</span>
                  <p className="text-xs text-gray-500">
                    Receive shift assignments, timing modifications, and cancellation alerts.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.volunteerUpdates}
                  disabled={isSavingPrefs}
                  onChange={(e) =>
                    handleSavePreferences({ volunteerUpdates: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300 text-maroon-600 focus:ring-maroon-500"
                />
              </label>

              <label className="flex items-start justify-between gap-4 rounded-lg border border-gold-100 p-4 hover:bg-gold-50/40 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-gray-900">Committee Announcements</span>
                  <p className="text-xs text-gray-500">
                    Receive official workspace broadcasts and festival community announcements.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.committeeAnnouncements}
                  disabled={isSavingPrefs}
                  onChange={(e) =>
                    handleSavePreferences({ committeeAnnouncements: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300 text-maroon-600 focus:ring-maroon-500"
                />
              </label>

              <label className="flex items-start justify-between gap-4 rounded-lg border border-gold-100 p-4 hover:bg-gold-50/40 cursor-pointer">
                <div>
                  <span className="text-sm font-semibold text-gray-900">Nonessential Email Deliveries</span>
                  <p className="text-xs text-gray-500">
                    Allow sending email copies for voluntary updates alongside in-app alerts.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferences.emailNotifications}
                  disabled={isSavingPrefs}
                  onChange={(e) =>
                    handleSavePreferences({ emailNotifications: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-gray-300 text-maroon-600 focus:ring-maroon-500"
                />
              </label>

              <div className="mt-6 flex items-center gap-2 text-xs text-gray-500 border-t border-gold-100 pt-4">
                <ShieldCheck size={16} className="text-green-600" />
                <span>
                  Essential transaction confirmations and account-security alerts cannot be disabled.
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Notifications List */
        <div className="space-y-4">
          {isLoading && (
            <div className="flex items-center justify-center py-16 text-gray-500">
              <Loader2 className="h-6 w-6 animate-spin text-maroon-700" />
              <span className="ml-2 text-sm">Loading notifications...</span>
            </div>
          )}

          {!isLoading && error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
              {error}
            </div>
          )}

          {!isLoading && !error && notifications.length === 0 && (
            <div className="rounded-xl border border-dashed border-gold-200 bg-white p-12 text-center">
              <Bell className="mx-auto h-12 w-12 text-gold-400" />
              <h3 className="mt-3 text-base font-semibold text-gray-900">No notifications</h3>
              <p className="mt-1 text-sm text-gray-500">
                {activeTab === "unread"
                  ? "You have marked all notifications as read."
                  : "You do not have any notifications at this moment."}
              </p>
            </div>
          )}

          {!isLoading && !error && notifications.length > 0 && (
            <div className="divide-y divide-gold-100 rounded-xl border border-gold-200 bg-white shadow-sm overflow-hidden">
              {notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 transition-colors hover:bg-gold-50/50 ${
                    !notif.read ? "bg-amber-50/30" : "bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="pt-0.5">
                      {!notif.read ? (
                        <span className="flex h-2.5 w-2.5 rounded-full bg-maroon-600" title="Unread" />
                      ) : (
                        <span className="flex h-2.5 w-2.5 rounded-full bg-gray-200" title="Read" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-gold-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-maroon-800">
                          {notif.category}
                        </span>
                        {notif.committeeName && (
                          <span className="text-xs font-medium text-gray-500">
                            • {notif.committeeName}
                          </span>
                        )}
                        <span className="text-xs text-gray-400">
                          • {new Date(notif.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="mt-1 text-sm font-semibold text-gray-900">
                        {notif.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-gray-600 leading-relaxed">
                        {notif.message}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center">
                    {notif.destinationPath && (
                      <Link
                        href={notif.destinationPath}
                        onClick={() => {
                          if (!notif.read) handleMarkAsRead(notif.id);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-gold-200 bg-white px-2.5 py-1.5 text-xs font-medium text-maroon-700 hover:bg-gold-50"
                      >
                        <span>View</span>
                        <ExternalLink size={12} />
                      </Link>
                    )}

                    {!notif.read && (
                      <button
                        type="button"
                        onClick={(e) => handleMarkAsRead(notif.id, e)}
                        title="Mark as read"
                        className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                      >
                        <Check size={12} />
                        <span>Read</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination Controls */}
          {!isLoading && totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between border-t border-gold-200 pt-4">
              <p className="text-xs text-gray-500">
                Showing page <span className="font-semibold text-gray-900">{page}</span> of{" "}
                <span className="font-semibold text-gray-900">{totalPages}</span> ({total} total)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-gold-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gold-50 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-md border border-gold-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gold-50 disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
