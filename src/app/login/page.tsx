"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, AlertCircle, Loader2 } from "lucide-react";
import { TextInput, PasswordInput } from "@/components/auth";
import { Button } from "@/components/ui";
import type { ApiResponse } from "@/types";

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errorMessage) setErrorMessage("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data: ApiResponse = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(
          data.message || "Invalid credentials. Please verify your details."
        );
        setIsSubmitting(false);
        return;
      }

      // Successful login -> Navigate to dashboard
      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrorMessage("A network error occurred. Please try again.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-140px)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-300 bg-gold-100/60 px-3 py-1 text-xs font-semibold text-maroon-800">
            <Sparkles size={14} aria-hidden="true" /> Welcome Back
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-maroon-950">
            Log In to PujaSphere
          </h1>
          <p className="mt-2 text-sm text-maroon-600">
            Access your committee activities, volunteer updates, and contributions.
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-gold-200 bg-white p-6 shadow-xl sm:p-8">
          {errorMessage && (
            <div className="mb-6 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <AlertCircle size={20} className="shrink-0 text-red-600" aria-hidden="true" />
              <div>
                <span>{errorMessage}</span>
                {errorMessage.includes("verify your email") && (
                  <div className="mt-2">
                    <Link
                      href="/verify-email"
                      className="font-bold underline hover:text-red-950"
                    >
                      Resend verification email &rarr;
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <TextInput
              label="Email Address"
              name="email"
              type="email"
              required
              placeholder="your.email@example.com"
              value={formData.email}
              onChange={handleChange}
              disabled={isSubmitting}
              autoComplete="email"
            />

            <div>
              <PasswordInput
                label="Password"
                name="password"
                required
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                disabled={isSubmitting}
                autoComplete="current-password"
              />
              <div className="mt-2 flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-maroon-700 hover:text-maroon-950 hover:underline"
                >
                  Forgot your password?
                </Link>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full"
              size="lg"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" />
                  Signing In...
                </>
              ) : (
                "Log In"
              )}
            </Button>

            <div className="pt-2 text-center text-sm text-maroon-700">
              Don&apos;t have an account yet?{" "}
              <Link
                href="/register"
                className="font-semibold text-maroon-800 underline hover:text-maroon-950"
              >
                Register here
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
