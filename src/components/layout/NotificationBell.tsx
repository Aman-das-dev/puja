"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Check, CheckCheck, ExternalLink, Loader2 } from "lucide-react";
import type { SafeNotification } from "@/types";

const emptySubscribe = () => () => {};

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<SafeNotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Poll or fetch unread count on mount
  useEffect(() => {
    let isMounted = true;

    async function checkAuthAndCount() {
      if (typeof window === "undefined") return;
      try {
        const res = await fetch("/api/notifications/unread-count");
        if (!isMounted) return;

        if (res.status === 401) {
          setIsAuthenticated(false);
          return;
        }

        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            setIsAuthenticated(true);
            setUnreadCount(json.data.unreadCount || 0);
          }
        }
      } catch {
        if (isMounted) setIsAuthenticated(false);
      }
    }

    checkAuthAndCount();
    const interval = setInterval(checkAuthAndCount, 45000); // Periodic refresh every 45s

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Fetch recent notifications when dropdown opens
  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;

    let isMounted = true;
    async function fetchRecent() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/notifications?limit=5&page=1");
        if (!isMounted) return;

        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            setNotifications(json.data.notifications || []);
            setUnreadCount(json.data.unreadCount ?? 0);
          }
        } else {
          setError("Failed to load notifications");
        }
      } catch {
        if (isMounted) setError("Network error loading notifications");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    fetchRecent();

    return () => {
      isMounted = false;
    };
  }, [isOpen, isAuthenticated]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Escape key to close
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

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
      console.error("Failed to mark notification as read:", err);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (isMarkingAll || unreadCount === 0) return;
    setIsMarkingAll(true);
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
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleNotificationClick = async (notif: SafeNotification) => {
    if (!notif.read) {
      await handleMarkAsRead(notif.id);
    }
    setIsOpen(false);
    if (notif.destinationPath) {
      router.push(notif.destinationPath);
    }
  };

  if (!mounted || isAuthenticated === false || isAuthenticated === null) {
    return null;
  }

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      <button
        type="button"
        id="notification-bell-button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative rounded-lg p-2 text-maroon-700 transition-colors hover:bg-maroon-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon-700"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell size={20} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            id="notification-unread-badge"
            className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white shadow-sm ring-1 ring-white"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          id="notification-dropdown-menu"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-gold-200/80 bg-white p-2 shadow-xl ring-1 ring-black/5 z-50 animate-in fade-in-50 zoom-in-95 duration-100"
          role="region"
          aria-label="Recent notifications"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gold-100 px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-maroon-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-gold-100 px-2 py-0.5 text-xs font-semibold text-maroon-800">
                  {unreadCount} new
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                id="mark-all-read-btn"
                onClick={handleMarkAllAsRead}
                disabled={isMarkingAll}
                className="flex items-center gap-1 text-xs font-medium text-maroon-700 hover:text-maroon-900 transition-colors disabled:opacity-50"
              >
                <CheckCheck size={14} />
                <span>{isMarkingAll ? "Marking..." : "Mark all read"}</span>
              </button>
            )}
          </div>

          {/* List Content */}
          <div className="max-h-80 overflow-y-auto divide-y divide-gold-50 py-1">
            {isLoading && (
              <div className="flex items-center justify-center py-8 text-maroon-600 text-sm gap-2">
                <Loader2 size={16} className="animate-spin text-maroon-700" />
                <span>Loading notifications...</span>
              </div>
            )}

            {!isLoading && error && (
              <div className="p-4 text-center text-xs text-red-600">
                {error}
              </div>
            )}

            {!isLoading && !error && notifications.length === 0 && (
              <div className="py-8 text-center text-xs text-gray-500">
                No notifications yet.
              </div>
            )}

            {!isLoading &&
              !error &&
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  className={`group relative flex cursor-pointer flex-col gap-1 p-3 transition-colors hover:bg-gold-50/60 rounded-lg ${
                    !notif.read ? "bg-amber-50/40" : "bg-white"
                  }`}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      handleNotificationClick(notif);
                    }
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {!notif.read && (
                        <span
                          className="h-2 w-2 rounded-full bg-maroon-600 flex-shrink-0"
                          aria-label="Unread"
                        />
                      )}
                      <h4 className="text-xs font-semibold text-gray-900 leading-tight">
                        {notif.title}
                      </h4>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      {!notif.read && (
                        <button
                          type="button"
                          onClick={(e) => handleMarkAsRead(notif.id, e)}
                          title="Mark as read"
                          className="text-gray-400 hover:text-maroon-700 p-0.5 transition-colors"
                          aria-label="Mark single notification as read"
                        >
                          <Check size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                    {notif.message}
                  </p>

                  <div className="flex items-center justify-between text-[10px] text-gray-400 pt-1">
                    <span className="font-medium text-gold-700 uppercase tracking-wider">
                      {notif.category}
                    </span>
                    <span>{new Date(notif.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
          </div>

          {/* Footer */}
          <div className="border-t border-gold-100 p-2 text-center">
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center justify-center gap-1 text-xs font-medium text-maroon-800 hover:text-maroon-900 transition-colors w-full py-1.5 rounded-md hover:bg-gold-50"
            >
              <span>View all notifications</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
