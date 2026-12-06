"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
  ArrowRight,
} from "lucide-react";
import { TextInput } from "@/components/auth";
import { Button } from "@/components/ui";
import type { ApiResponse } from "@/types";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";

  const [token, setToken] = useState(tokenFromUrl);
  const [status, setStatus] = useState<"idle" | "verifying" | "success" | "error">(
    tokenFromUrl ? "verifying" : "idle"
  );
  const [message, setMessage] = useState("");

  // Resend form state
  const [resendEmail, setResendEmail] = useState("");
  const [resendStatus, setResendStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [resendMessage, setResendMessage] = useState("");
  const [resendDevUrl, setResendDevUrl] = useState<string | null>(null);

  const hasRequestedRef = useRef(false);

  useEffect(() => {
    if (!tokenFromUrl || hasRequestedRef.current) return;
    hasRequestedRef.current = true;

    async function executeVerification() {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: tokenFromUrl }),
        });

        const data: ApiResponse = await res.json();

        if (res.ok && data.success) {
          setStatus("success");
          setMessage(data.message || "Your email address has been verified!");
        } else {
          setStatus("error");
          setMessage(
            data.message ||
              "This verification link is invalid, expired, or has already been used."
          );
        }
      } catch {
        setStatus("error");
        setMessage("A network error occurred while verifying your email.");
      }
    }

    executeVerification();
  }, [tokenFromUrl]);

  const handleManualVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;

    setStatus("verifying");
    setMessage("");

    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim() }),
      });

      const data: ApiResponse = await res.json();

      if (res.ok && data.success) {
        setStatus("success");
        setMessage(data.message || "Your email address has been verified!");
      } else {
        setStatus("error");
        setMessage(
          data.message ||
            "This verification token is invalid, expired, or has already been used."
        );
      }
    } catch {
      setStatus("error");
      setMessage("A network error occurred while verifying your token.");
    }
  };

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim()) return;

    setResendStatus("submitting");
    setResendMessage("");

    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resendEmail.trim() }),
      });

      const data: ApiResponse = await res.json();

      setResendStatus(data.success ? "success" : "error");
      const devUrl = (data.data as Record<string, unknown>)?.devVerificationUrl as string | undefined;
      setResendDevUrl(devUrl || null);
      setResendMessage(
        data.message ||
          "If an account exists, a new verification link has been sent."
      );
    } catch {
      setResendStatus("error");
      setResendMessage("Network error. Please try again.");
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-lg space-y-8">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-300 bg-gold-100/60 px-3 py-1 text-xs font-semibold text-maroon-800">
            <Sparkles size={14} aria-hidden="true" /> Email Verification
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-maroon-950">
            Verify Your PujaSphere Account
          </h1>
          <p className="mt-2 text-sm text-maroon-600">
            Confirm your email address to activate your account and access features.
          </p>
        </div>

        {/* Verification Status Card */}
        <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-xl sm:p-8">
          {status === "verifying" && (
            <div className="py-8 text-center">
              <Loader2
                size={40}
                className="mx-auto animate-spin text-maroon-700"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-lg font-bold text-maroon-900">
                Verifying your email...
              </h2>
              <p className="mt-1 text-sm text-maroon-600">
                Please wait while we confirm your security token.
              </p>
            </div>
          )}

          {status === "success" && (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
                <CheckCircle2 size={32} aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-2xl font-bold text-maroon-900">
                Email Verified!
              </h2>
              <p className="mt-2 text-sm text-maroon-700">{message}</p>
              <div className="mt-6">
                <Button href="/login" size="lg" className="w-full">
                  Sign In to Your Account
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {status === "error" && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                <AlertCircle
                  size={20}
                  className="shrink-0 text-red-600"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Verification Unsuccessful</p>
                  <p className="mt-1">{message}</p>
                </div>
              </div>

              {/* Manual Token Form */}
              <form onSubmit={handleManualVerify} className="space-y-3 pt-2">
                <TextInput
                  label="Enter verification token manually"
                  name="manualToken"
                  placeholder="Paste token from verification email"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
                <Button type="submit" variant="secondary" className="w-full">
                  Submit Token
                </Button>
              </form>
            </div>
          )}

          {status === "idle" && (
            <form onSubmit={handleManualVerify} className="space-y-4">
              <p className="text-sm text-maroon-700">
                If you have a verification token from your email, enter it below:
              </p>
              <TextInput
                label="Verification Token"
                name="token"
                required
                placeholder="Paste token from email"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              <Button type="submit" className="w-full">
                Verify Email
              </Button>
            </form>
          )}
        </div>

        {/* Resend Verification Card */}
        {status !== "success" && (
          <div className="rounded-2xl border border-gold-200 bg-white p-6 shadow-md sm:p-8">
            <div className="flex items-center gap-2">
              <Mail size={18} className="text-maroon-700" aria-hidden="true" />
              <h2 className="text-base font-bold text-maroon-900">
                Need a new verification link?
              </h2>
            </div>
            <p className="mt-1 text-xs text-maroon-600">
              Verification links expire in 30 minutes. Enter your email address to receive a fresh link.
            </p>

            {resendMessage && (
              <div
                className={`mt-4 rounded-lg p-3 text-xs ${
                  resendStatus === "success"
                    ? "bg-green-50 text-green-800 border border-green-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                <p>{resendMessage}</p>
                {resendDevUrl && (
                  <div className="mt-2 pt-2 border-t border-green-200">
                    <p className="font-semibold text-emerald-950">🛠️ Development Mode:</p>
                    <a
                      href={resendDevUrl}
                      className="mt-1 inline-block font-semibold text-emerald-800 underline hover:text-emerald-950"
                    >
                      Click here to verify email immediately
                    </a>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleResend} className="mt-4 space-y-3">
              <TextInput
                label="Account Email"
                name="resendEmail"
                type="email"
                required
                placeholder="Enter registered email"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                disabled={resendStatus === "submitting"}
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={resendStatus === "submitting"}
                className="w-full"
              >
                {resendStatus === "submitting" ? (
                  <>
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    Sending Link...
                  </>
                ) : (
                  "Resend Verification Link"
                )}
              </Button>
            </form>
          </div>
        )}

        <div className="text-center text-xs text-maroon-600">
          Already verified?{" "}
          <Link href="/login" className="font-semibold underline hover:text-maroon-900">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 size={32} className="animate-spin text-maroon-700" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
