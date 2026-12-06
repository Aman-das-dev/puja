"use client";

import { useState } from "react";
import Link from "next/link";
import { Sparkles, Mail, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { TextInput } from "@/components/auth";
import { Button } from "@/components/ui";
import type { ApiResponse } from "@/types";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setStatus("submitting");
    setMessage("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data: ApiResponse = await res.json();

      setStatus("success");
      setMessage(
        data.message ||
          "If an account exists with this email address, password reset instructions have been sent."
      );
    } catch {
      setStatus("error");
      setMessage("A network error occurred. Please try again.");
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-300 bg-gold-100/60 px-3 py-1 text-xs font-semibold text-maroon-800">
            <Sparkles size={14} aria-hidden="true" /> Password Recovery
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-maroon-950">
            Forgot Password?
          </h1>
          <p className="mt-2 text-sm text-maroon-600">
            Enter your email to receive secure password recovery instructions.
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-gold-200 bg-white p-6 shadow-xl sm:p-8">
          {status === "success" ? (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
                <CheckCircle2 size={32} aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-xl font-bold text-maroon-900">
                Check Your Inbox
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-maroon-700">
                {message}
              </p>
              <div className="mt-6 flex flex-col gap-3">
                <Button href="/login">Return to Login</Button>
                <Button variant="ghost" href="/">Home</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {status === "error" && (
                <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                  <AlertCircle size={20} className="shrink-0 text-red-600" aria-hidden="true" />
                  <span>{message}</span>
                </div>
              )}

              <TextInput
                label="Registered Email Address"
                name="email"
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={status === "submitting"}
                autoComplete="email"
                helperText="Reset instructions will be delivered to this address if registered."
              />

              <Button
                type="submit"
                disabled={status === "submitting"}
                className="w-full"
                size="lg"
              >
                {status === "submitting" ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                    Sending Instructions...
                  </>
                ) : (
                  <>
                    <Mail size={18} aria-hidden="true" />
                    Send Reset Link
                  </>
                )}
              </Button>

              <div className="pt-2 text-center text-sm text-maroon-700">
                Remembered your password?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-maroon-800 underline hover:text-maroon-950"
                >
                  Back to Login
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
