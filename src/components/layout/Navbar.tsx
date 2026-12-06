"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Menu, X, Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import { NotificationBell } from "./NotificationBell";

const navLinks = [
  { label: "Home", href: "/" },
  { label: "Workspaces", href: "/workspaces" },
  { label: "Passes", href: "/memberships" },
  { label: "Features", href: "/#features" },
  { label: "Pujas", href: "/#pujas" },
  { label: "How It Works", href: "/#how-it-works" },
] as const;

export function Navbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data?.data?.user?.globalRole === "SUPER_ADMIN") {
          setIsSuperAdmin(true);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-gold-200/60 bg-white/90 backdrop-blur-md">
      <nav
        className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8"
        aria-label="Main navigation"
      >
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 text-xl font-bold text-maroon-800 transition-colors hover:text-maroon-900"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-maroon-700 to-maroon-900 text-gold-300">
            <Sparkles size={20} aria-hidden="true" />
          </span>
          <span>PujaSphere</span>
        </Link>

        {/* Desktop nav links */}
        <div className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-4 py-2 text-sm font-medium text-maroon-700 transition-colors hover:bg-maroon-50 hover:text-maroon-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon-700"
            >
              {link.label}
            </Link>
          ))}
          {isSuperAdmin && (
            <Link
              href="/admin"
              className="rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 border border-amber-300 hover:bg-amber-500/20 transition-colors"
            >
              Admin Portal
            </Link>
          )}
        </div>

        {/* Desktop CTA & Notification Bell */}
        <div className="hidden items-center gap-3 md:flex">
          <NotificationBell />
          <Button variant="ghost" size="sm" href="/login">
            Sign In
          </Button>
          <Button size="sm" href="/register">
            Get Started
          </Button>
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-1 md:hidden">
          <NotificationBell />
          <button
            type="button"
            className="rounded-lg p-2 text-maroon-700 transition-colors hover:bg-maroon-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon-700"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <Menu size={24} aria-hidden="true" />
            )}
          </button>
        </div>
      </nav>

      {/* Mobile menu panel */}
      {mobileMenuOpen && (
        <div
          id="mobile-menu"
          className="border-t border-gold-200/60 bg-white px-4 pb-4 md:hidden"
        >
          <div className="flex flex-col gap-1 pt-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-lg px-4 py-3 text-sm font-medium text-maroon-700 transition-colors hover:bg-maroon-50"
                onClick={() => setMobileMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <hr className="my-2 border-gold-200" />
            <Button variant="ghost" size="sm" href="/login">
              Sign In
            </Button>
            <Button size="sm" href="/register">
              Get Started
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
