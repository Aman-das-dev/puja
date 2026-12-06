import { redirect } from "next/navigation";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/authorization";
import { getUserMemberships } from "@/lib/auth/membership-auth";
import { generateQrCodeDataUrl, getQrVerificationUrl } from "@/lib/membership/qr-token";
import { DigitalCard } from "@/components/membership/DigitalCard";
import { CreditCard, Building2, Plus, ArrowRight } from "lucide-react";

export const instant = false;

export default async function UserMembershipsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const memberships = await getUserMemberships(user.id);

  // Generate QR Code data URLs for each card server-side
  const membershipsWithQr = await Promise.all(
    memberships.map(async (m) => {
      try {
        const verifyUrl = getQrVerificationUrl(m.id);
        const qrDataUrl = await generateQrCodeDataUrl(verifyUrl);
        return { membership: m, qrDataUrl };
      } catch {
        return { membership: m, qrDataUrl: undefined };
      }
    })
  );

  return (
    <main className="min-h-screen bg-sand-50 py-10 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="p-1.5 rounded-lg bg-amber-100 text-amber-800">
                <CreditCard className="w-5 h-5" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Digital Identity Pass
              </span>
            </div>
            <h1 className="text-3xl font-serif font-black text-maroon-950">
              My Membership Passes
            </h1>
            <p className="text-xs text-stone-600 mt-1">
              Official digital ID cards for your active Puja committees. Tap to download printable PDF cards or present your QR pass for instant on-ground verification.
            </p>
          </div>

          <Link
            href="/workspaces"
            className="px-4 py-2 rounded-xl bg-maroon-900 text-amber-100 hover:bg-maroon-800 text-xs font-semibold transition flex items-center gap-1.5 shadow"
          >
            <Building2 className="w-4 h-4 text-amber-300" /> Explore Workspaces
          </Link>
        </div>

        {/* Memberships Cards List */}
        {membershipsWithQr.length === 0 ? (
          <div className="bg-white rounded-3xl border border-amber-200/80 p-12 text-center shadow-md max-w-md mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-4 text-amber-700">
              <CreditCard className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-serif font-bold text-maroon-950 mb-2">
              No Membership Passes Yet
            </h3>
            <p className="text-xs text-stone-600 mb-6 leading-relaxed">
              You do not have any active approved memberships yet. Browse available Puja committee workspaces to apply for official membership.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <Link
                href="/workspaces"
                className="px-5 py-2.5 rounded-xl bg-maroon-900 text-amber-100 hover:bg-maroon-800 text-xs font-semibold transition flex items-center justify-center gap-2 shadow"
              >
                Browse Committees <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/workspaces/new"
                className="px-5 py-2.5 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-50 text-xs font-semibold transition flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" /> Create Workspace
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
            {membershipsWithQr.map(({ membership, qrDataUrl }) => (
              <DigitalCard
                key={membership.id}
                membership={membership}
                qrDataUrl={qrDataUrl}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
