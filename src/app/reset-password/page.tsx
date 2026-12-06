"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  ArrowRight,
} from "lucide-react";
import { PasswordInput, TextInput } from "@/components/auth";
import { Button } from "@/components/ui";
import type { ApiResponse } from "@/types";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") || "";

  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalMessage, setGeneralMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setGeneralMessage("");

    if (!token.trim()) {
      setErrors({ token: "Reset token is required" });
      return;
    }

    if (password !== confirmPassword) {
      setErrors({ confirmPassword: "Passwords do not match" });
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token.trim(),
          password,
          confirmPassword,
        }),
      });

      const data: ApiResponse = await res.json();

      if (!res.ok || !data.success) {
        if (data.errors) {
          const flat: Record<string, string> = {};
          for (const [key, msgs] of Object.entries(data.errors)) {
            flat[key] = msgs[0];
          }
          setErrors(flat);
        } else {
          setGeneralMessage(
            data.message || "Unable to reset password. The link may have expired."
          );
        }
        setIsSubmitting(false);
        return;
      }

      setIsSuccess(true);
      setGeneralMessage(data.message || "Password reset successfully!");
    } catch {
      setGeneralMessage("A network error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-300 bg-gold-100/60 px-3 py-1 text-xs font-semibold text-maroon-800">
            <Sparkles size={14} aria-hidden="true" /> Security
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-maroon-950">
            Set New Password
          </h1>
          <p className="mt-2 text-sm text-maroon-600">
            Choose a strong password with at least 12 characters.
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-gold-200 bg-white p-6 shadow-xl sm:p-8">
          {isSuccess ? (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
                <CheckCircle2 size={32} aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-bold text-maroon-900">
                Password Updated!
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-maroon-700">
                {generalMessage}
              </p>
              <div className="mt-6">
                <Button href="/login" size="lg" className="w-full">
                  Sign In with New Password
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {generalMessage && (
                <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  <AlertCircle size={20} className="shrink-0 text-red-600" aria-hidden="true" />
                  <span>{generalMessage}</span>
                </div>
              )}

              {/* Show token input only if not provided in URL */}
              {!tokenFromUrl && (
                <TextInput
                  label="Reset Token"
                  name="token"
                  required
                  placeholder="Paste token from reset email"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  error={errors.token}
                  disabled={isSubmitting}
                />
              )}

              <PasswordInput
                label="New Password"
                name="password"
                required
                placeholder="At least 12 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                disabled={isSubmitting}
                autoComplete="new-password"
              />

              <PasswordInput
                label="Confirm New Password"
                name="confirmPassword"
                required
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                error={errors.confirmPassword}
                disabled={isSubmitting}
                autoComplete="new-password"
              />

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full"
                size="lg"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    Updating Password...
                  </>
                ) : (
                  <>
                    <KeyRound size={18} aria-hidden="true" />
                    Reset Password
                  </>
                )}
              </Button>

              <div className="pt-2 text-center text-sm text-maroon-700">
                <Link
                  href="/login"
                  className="font-semibold text-maroon-800 underline hover:text-maroon-950"
                >
                  Return to Login
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 size={32} className="animate-spin text-maroon-700" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
