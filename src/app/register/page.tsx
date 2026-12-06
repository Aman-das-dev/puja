"use client";

import { useState } from "react";
import Link from "next/link";
import { Sparkles, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { CategorySelector, TextInput, PasswordInput } from "@/components/auth";
import { Button } from "@/components/ui";
import type { RegistrationCategory, ApiResponse } from "@/types";

export default function RegisterPage() {
  const [category, setCategory] = useState<RegistrationCategory>("COMMITTEE_MEMBER");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    termsAccepted: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [generalMessage, setGeneralMessage] = useState("");
  const [devVerificationUrl, setDevVerificationUrl] = useState<string | null>(null);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (errors[name]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setGeneralMessage("");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          registrationCategory: category,
        }),
      });

      const data: ApiResponse = await res.json();

      if (!res.ok || !data.success) {
        if (data.errors) {
          const flatErrors: Record<string, string> = {};
          for (const [key, msgs] of Object.entries(data.errors)) {
            flatErrors[key] = msgs[0];
          }
          setErrors(flatErrors);
        } else {
          setGeneralMessage(data.message || "Registration failed. Please try again.");
        }
        setIsSubmitting(false);
        return;
      }

      setSubmitSuccess(true);
      const devUrl = (data.data as Record<string, unknown>)?.devVerificationUrl as string | undefined;
      if (devUrl) {
        setDevVerificationUrl(devUrl);
      }
      setGeneralMessage(
        data.message ||
          "Registration successful. Please check your email to verify your account."
      );
    } catch {
      setGeneralMessage("An unexpected network error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitSuccess) {
    return (
      <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-2xl border border-gold-200 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700">
            <CheckCircle2 size={32} aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-2xl font-bold text-maroon-900">
            Registration Received!
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-maroon-700">
            {generalMessage}
          </p>
          <div className="mt-6 rounded-lg bg-gold-50 border border-gold-200 p-4 text-xs text-maroon-800 text-left">
            <p className="font-semibold">What happens next?</p>
            <ul className="mt-1 list-disc list-inside space-y-1">
              <li>Open the verification email sent to <strong>{formData.email}</strong></li>
              <li>Click the verification link within 30 minutes</li>
              <li>Log in to access your PujaSphere profile</li>
            </ul>
          </div>

          {devVerificationUrl && (
            <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-300 p-4 text-xs text-emerald-900 text-left">
              <p className="font-semibold text-emerald-950">🛠️ Development Mode — Instant Email Verification:</p>
              <p className="mt-1 text-emerald-800 leading-relaxed">
                SMTP email delivery is simulated in local development. You do not need to wait for an email. Click below to verify immediately:
              </p>
              <div className="mt-3">
                <Button href={devVerificationUrl} className="w-full text-xs py-2 bg-emerald-700 hover:bg-emerald-800">
                  Verify Email Now (Instant)
                </Button>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <Button href="/login">Proceed to Login</Button>
            <Button variant="ghost" href="/">Return to Home</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-140px)] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-300 bg-gold-100/60 px-3 py-1 text-xs font-semibold text-maroon-800">
            <Sparkles size={14} aria-hidden="true" /> Join PujaSphere
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-maroon-950 sm:text-4xl">
            Create Your Account
          </h1>
          <p className="mt-2 text-sm text-maroon-600">
            One platform connecting committees, volunteers, and donors across all Puja celebrations.
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-gold-200 bg-white p-6 shadow-xl sm:p-10">
          {generalMessage && (
            <div className="mb-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <AlertCircle size={20} className="shrink-0 text-red-600" aria-hidden="true" />
              <span>{generalMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            {/* Category Selector */}
            <CategorySelector
              selected={category}
              onChange={setCategory}
              disabled={isSubmitting}
            />

            {/* Name */}
            <TextInput
              label="Full Name"
              name="name"
              required
              placeholder="e.g. Ananya Sen"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              disabled={isSubmitting}
              autoComplete="name"
            />

            {/* Email */}
            <TextInput
              label="Email Address"
              name="email"
              type="email"
              required
              placeholder="ananya@example.com"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              disabled={isSubmitting}
              autoComplete="email"
              helperText="We will send a single-use verification link to this address."
            />

            {/* Phone */}
            <TextInput
              label="Phone Number (Optional)"
              name="phone"
              type="tel"
              placeholder="+91 98765 43210"
              value={formData.phone}
              onChange={handleChange}
              error={errors.phone}
              disabled={isSubmitting}
              autoComplete="tel"
            />

            {/* Passwords */}
            <div className="grid gap-4 sm:grid-cols-2">
              <PasswordInput
                label="Password"
                name="password"
                required
                placeholder="At least 12 characters"
                value={formData.password}
                onChange={handleChange}
                error={errors.password}
                disabled={isSubmitting}
                autoComplete="new-password"
              />

              <PasswordInput
                label="Confirm Password"
                name="confirmPassword"
                required
                placeholder="Repeat password"
                value={formData.confirmPassword}
                onChange={handleChange}
                error={errors.confirmPassword}
                disabled={isSubmitting}
                autoComplete="new-password"
              />
            </div>

            {/* Terms checkbox */}
            <div className="space-y-1">
              <label className="flex items-start gap-3 text-sm text-maroon-800 cursor-pointer">
                <input
                  type="checkbox"
                  name="termsAccepted"
                  checked={formData.termsAccepted}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  className="mt-1 h-4 w-4 rounded border-gold-300 text-maroon-700 focus:ring-maroon-700"
                />
                <span>
                  I agree to the{" "}
                  <Link href="/terms" className="font-semibold text-maroon-700 underline hover:text-maroon-900">
                    Terms of Service
                  </Link>{" "}
                  and acknowledge the{" "}
                  <Link href="/privacy" className="font-semibold text-maroon-700 underline hover:text-maroon-900">
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {errors.termsAccepted && (
                <p className="text-xs font-medium text-red-600">
                  {errors.termsAccepted}
                </p>
              )}
            </div>

            {/* Submit */}
            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full"
              size="lg"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  Creating Account...
                </>
              ) : (
                "Create PujaSphere Account"
              )}
            </Button>

            <div className="pt-2 text-center text-sm text-maroon-700">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-maroon-800 underline hover:text-maroon-950"
              >
                Log In
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
