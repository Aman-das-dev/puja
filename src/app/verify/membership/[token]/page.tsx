import mongoose from "mongoose";
import Link from "next/link";
import { connectToDatabase } from "@/lib/db";
import { Membership } from "@/models/Membership";
import { Committee } from "@/models/Committee";
import { User } from "@/models/User";
import { hashQrToken } from "@/lib/membership/qr-token";
import { toPublicVerification } from "@/lib/membership/membership-sanitize";
import { CheckCircle2, XCircle, AlertTriangle, Building2, Calendar, ShieldCheck, ArrowRight } from "lucide-react";

export const instant = false;

interface VerifyPageProps {
  params: Promise<{ token: string }>;
}

export default async function VerifyMembershipPage({ params }: VerifyPageProps) {
  const { token } = await params;

  await connectToDatabase();

  let membership = null;

  if (token && token.trim().length === 64) {
    const tokenHash = hashQrToken(token);
    membership = await Membership.findOne({ qrTokenHash: tokenHash });
  } else if (token && mongoose.Types.ObjectId.isValid(token) && token.trim().length === 24) {
    membership = await Membership.findById(token);
  }

  let verification = null;
  if (membership) {
    const committee = await Committee.findById(membership.committeeId);
    const memberUser = await User.findById(membership.userId);
    if (committee && memberUser) {
      verification = toPublicVerification(membership, committee, memberUser.name);
    }
  }

  return (
    <main className="min-h-screen bg-sand-50 py-12 px-4 sm:px-6 flex flex-col justify-center items-center">
      <div className="max-w-md w-full">
        {/* Platform Header */}
        <div className="text-center mb-6">
          <Link href="/" className="inline-block">
            <span className="font-serif font-black text-2xl text-maroon-950 tracking-wide">
              PujaSphere
            </span>
          </Link>
          <div className="text-xs text-amber-800 font-semibold uppercase tracking-widest mt-0.5">
            Official Pass Verification
          </div>
        </div>

        {/* Verification Card */}
        {verification && verification.valid ? (
          <div className="bg-white rounded-3xl border-2 border-emerald-300 shadow-xl overflow-hidden p-6 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center mx-auto text-emerald-700">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                <ShieldCheck className="w-4 h-4" /> Official Active Member
              </span>
              <h2 className="text-2xl font-serif font-black text-maroon-950 mt-3">
                {verification.memberName}
              </h2>
              <div className="font-mono text-base font-bold text-maroon-800 tracking-wider mt-1">
                {verification.membershipNumber}
              </div>
            </div>

            {/* Committee Details */}
            <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200 text-left space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <Building2 className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
                <div>
                  <span className="text-[10px] uppercase font-semibold text-stone-500 block">
                    Committee
                  </span>
                  <span className="font-bold text-stone-900 text-sm">
                    {verification.committeeName}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Calendar className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />
                <div>
                  <span className="text-[10px] uppercase font-semibold text-stone-500 block">
                    Issued Date
                  </span>
                  <span className="font-medium text-stone-800">
                    {new Date(verification.issuedAt).toLocaleDateString("en-IN", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </span>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-stone-400">
              Verified online on {new Date().toLocaleString()} via PujaSphere Secure Registry.
            </div>
          </div>
        ) : verification && !verification.valid ? (
          <div className="bg-white rounded-3xl border-2 border-amber-300 shadow-xl overflow-hidden p-6 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-amber-100 border border-amber-300 flex items-center justify-center mx-auto text-amber-800">
              <AlertTriangle className="w-9 h-9" />
            </div>

            <div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
                Membership Inactive / {verification.status}
              </span>
              <h2 className="text-xl font-serif font-bold text-maroon-950 mt-3">
                {verification.memberName}
              </h2>
              <div className="font-mono text-sm font-bold text-stone-600 mt-1">
                {verification.membershipNumber}
              </div>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              This membership pass is currently <strong>{verification.status}</strong> and is not valid for active committee credentials.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border-2 border-red-200 shadow-xl overflow-hidden p-6 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-red-100 border border-red-300 flex items-center justify-center mx-auto text-red-700">
              <XCircle className="w-9 h-9" />
            </div>

            <div>
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-red-100 text-red-800 border border-red-200">
                Invalid Pass
              </span>
              <h2 className="text-xl font-serif font-bold text-maroon-950 mt-3">
                Verification Failed
              </h2>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              The scanned pass could not be verified in the PujaSphere registry. The QR token may be invalid, revoked, or non-existent.
            </p>
          </div>
        )}

        {/* Back Link */}
        <div className="text-center mt-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-maroon-900 hover:text-maroon-700 font-semibold transition"
          >
            Visit PujaSphere Platform <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </main>
  );
}
