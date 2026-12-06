import Link from "next/link";
import { Sparkles } from "lucide-react";

const footerLinks = {
  platform: [
    { label: "Features", href: "#features" },
    { label: "Supported Pujas", href: "#pujas" },
    { label: "How It Works", href: "#how-it-works" },
  ],
  legal: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
    { label: "Contact", href: "/contact" },
  ],
} as const;

export function Footer() {
  const currentYear = 2026;

  return (
    <footer className="border-t border-gold-200/60 bg-maroon-950 text-maroon-200">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand column */}
          <div className="sm:col-span-2 lg:col-span-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xl font-bold text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gold-400 to-gold-600 text-maroon-900">
                <Sparkles size={18} aria-hidden="true" />
              </span>
              PujaSphere
            </Link>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-maroon-300">
              One Platform. Every Puja. Every Community. Manage memberships,
              volunteers, events, and donations for any Puja committee —
              all in one place.
            </p>
          </div>

          {/* Platform links */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gold-400">
              Platform
            </h3>
            <ul className="mt-4 space-y-2">
              {footerLinks.platform.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-maroon-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 rounded"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal links */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gold-400">
              Legal
            </h3>
            <ul className="mt-4 space-y-2">
              {footerLinks.legal.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-maroon-300 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 rounded"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 border-t border-maroon-800 pt-6 text-center text-xs text-maroon-400">
          <p>© {currentYear} PujaSphere. All rights reserved.</p>
          <p className="mt-1">
            Built for Puja committees and festival communities everywhere.
          </p>
        </div>
      </div>
    </footer>
  );
}
