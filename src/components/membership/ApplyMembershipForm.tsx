"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { User, Phone, MapPin, MessageSquare, AlertCircle, CheckCircle2, ArrowRight } from "lucide-react";

interface ApplyMembershipFormProps {
  committeeSlug: string;
  committeeName: string;
  defaultFullName: string;
  defaultPhone?: string;
}

export function ApplyMembershipForm({
  committeeSlug,
  committeeName,
  defaultFullName,
  defaultPhone = "",
}: ApplyMembershipFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(defaultFullName);
  const [phone, setPhone] = useState(defaultPhone);
  const [address, setAddress] = useState("");
  const [message, setMessage] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [successAppNumber, setSuccessAppNumber] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setFieldErrors({});

    try {
      const res = await fetch(
        `/api/workspaces/${committeeSlug}/membership-applications`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName,
            phone: phone || undefined,
            address: address || undefined,
            message: message || undefined,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.message || "Failed to submit application");
        if (data.errors) setFieldErrors(data.errors);
        return;
      }

      setSuccessAppNumber(data.data.application.applicationNumber);
    } catch {
      setErrorMessage("Network error. Please try submitting again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (successAppNumber) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-amber-200/60 shadow-lg text-center max-w-lg mx-auto">
        <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4 text-emerald-700">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h3 className="text-2xl font-serif font-bold text-maroon-900 mb-2">
          Application Submitted!
        </h3>
        <p className="text-stone-600 mb-4 text-sm leading-relaxed">
          Your membership application for <strong>{committeeName}</strong> has been received by the committee organizers.
        </p>
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 mb-6">
          <span className="text-xs uppercase tracking-wider font-semibold text-amber-800">
            Application Reference
          </span>
          <div className="text-xl font-mono font-bold text-maroon-950 mt-1">
            {successAppNumber}
          </div>
        </div>
        <p className="text-xs text-stone-500 mb-6">
          A confirmation email has been dispatched. You will receive an update once committee administrators have reviewed your application.
        </p>
        <div className="flex justify-center gap-3">
          <button
            onClick={() => router.push(`/workspaces/${committeeSlug}`)}
            className="px-5 py-2.5 rounded-xl border border-stone-300 text-stone-700 text-sm font-medium hover:bg-stone-50 transition"
          >
            Back to Workspace
          </button>
          <button
            onClick={() => router.push("/memberships")}
            className="px-5 py-2.5 rounded-xl bg-maroon-900 text-amber-100 text-sm font-medium hover:bg-maroon-800 transition shadow flex items-center gap-2"
          >
            My Memberships <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-8 border border-amber-200/60 shadow-lg space-y-6">
      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 shrink-0" />
          <div className="text-sm text-red-800">{errorMessage}</div>
        </div>
      )}

      {/* Full Name */}
      <div>
        <label className="block text-sm font-semibold text-stone-800 mb-1.5">
          Full Name <span className="text-red-500">*</span>
        </label>
        <div className="relative">
          <User className="w-5 h-5 text-stone-400 absolute left-3.5 top-3" />
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Debashis Roy"
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-sm"
          />
        </div>
        {fieldErrors.fullName && (
          <p className="text-xs text-red-600 mt-1">{fieldErrors.fullName[0]}</p>
        )}
      </div>

      {/* Phone Number */}
      <div>
        <label className="block text-sm font-semibold text-stone-800 mb-1.5">
          Contact Phone <span className="text-stone-400 font-normal">(Optional)</span>
        </label>
        <div className="relative">
          <Phone className="w-5 h-5 text-stone-400 absolute left-3.5 top-3" />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-sm"
          />
        </div>
        {fieldErrors.phone && (
          <p className="text-xs text-red-600 mt-1">{fieldErrors.phone[0]}</p>
        )}
      </div>

      {/* Residential Address / Locality */}
      <div>
        <label className="block text-sm font-semibold text-stone-800 mb-1.5">
          Locality / Address <span className="text-stone-400 font-normal">(Optional)</span>
        </label>
        <div className="relative">
          <MapPin className="w-5 h-5 text-stone-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. Ring Road, Sector 4, Cuttack"
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-sm"
          />
        </div>
        {fieldErrors.address && (
          <p className="text-xs text-red-600 mt-1">{fieldErrors.address[0]}</p>
        )}
      </div>

      {/* Statement / Reason for Joining */}
      <div>
        <label className="block text-sm font-semibold text-stone-800 mb-1.5">
          Reason for Joining <span className="text-stone-400 font-normal">(Optional)</span>
        </label>
        <div className="relative">
          <MessageSquare className="w-5 h-5 text-stone-400 absolute left-3.5 top-3" />
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell the committee organizers why you wish to participate in organizing celebrations..."
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 text-sm resize-none"
          />
        </div>
        {fieldErrors.message && (
          <p className="text-xs text-red-600 mt-1">{fieldErrors.message[0]}</p>
        )}
      </div>

      <div className="pt-2">
        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 rounded-xl bg-maroon-900 text-amber-100 hover:bg-maroon-800 font-semibold text-sm transition shadow flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {isLoading ? "Submitting Application..." : "Submit Membership Application"}
        </button>
      </div>
    </form>
  );
}
