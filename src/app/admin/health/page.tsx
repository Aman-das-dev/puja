"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Database,
  Mail,
  CreditCard,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Server,
  Clock,
} from "lucide-react";
import type { DetailedSystemHealth } from "@/types";

import { Suspense } from "react";

export const dynamic = "force-dynamic";
export const instant = false;

export default function AdminHealthPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-stone-500">Loading system health diagnostics...</div>}>
      <AdminHealthContent />
    </Suspense>
  );
}

function AdminHealthContent() {
  const [health, setHealth] = useState<DetailedSystemHealth | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/health");
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load system diagnostics");
      }

      setHealth(json.data);
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const res = await fetch("/api/admin/health");
        const json = await res.json();

        if (!ignore && json.success) {
          setHealth(json.data);
        }
      } catch (err: unknown) {
        if (!ignore) setError((err as Error).message);
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl flex items-center gap-2.5">
            <Activity className="text-amber-600" size={28} />
            System Health & Diagnostics
          </h1>
          <p className="mt-1 text-xs text-stone-600 sm:text-sm">
            Live diagnostic connectivity telemetry for platform infrastructure and third-party integrations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchHealth(true)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-800 shadow-sm hover:bg-stone-50 disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
          Refresh Diagnostics
        </button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 flex items-start gap-3">
          <AlertTriangle size={20} className="shrink-0 text-rose-600" />
          <div>
            <h2 className="font-semibold text-sm">Diagnostic check failed</h2>
            <p className="mt-1 text-xs">{error}</p>
          </div>
        </div>
      ) : health ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {/* Platform Status Card */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Platform Core</span>
              <span className="rounded-xl bg-stone-100 p-2 text-stone-700">
                <Server size={18} />
              </span>
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
                <CheckCircle2 size={13} className="text-emerald-600" />
                {health.status.toUpperCase()}
              </span>
            </div>
            <div className="text-xs text-stone-600 space-y-1">
              <div>Service: <strong className="text-stone-900">{health.service}</strong></div>
              <div>Version: <strong className="text-stone-900">{health.version}</strong></div>
              <div>Environment: <strong className="text-stone-900">{health.environment}</strong></div>
            </div>
          </div>

          {/* Database Connectivity */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500">MongoDB Database</span>
              <span className="rounded-xl bg-stone-100 p-2 text-stone-700">
                <Database size={18} />
              </span>
            </div>
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold border ${
                  health.database.status === "connected"
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-rose-50 text-rose-800 border-rose-200"
                }`}
              >
                {health.database.status === "connected" ? (
                  <CheckCircle2 size={13} className="text-emerald-600" />
                ) : (
                  <AlertTriangle size={13} className="text-rose-600" />
                )}
                {health.database.status.toUpperCase()}
              </span>
            </div>
            <div className="text-xs text-stone-600 space-y-1">
              <div>Ping Latency: <strong className="text-stone-900">{health.database.pingMs ?? 0} ms</strong></div>
              <div className="text-[11px] text-stone-500">Connection string & credentials safely redacted.</div>
            </div>
          </div>

          {/* SMTP Integration */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Transactional Email</span>
              <span className="rounded-xl bg-stone-100 p-2 text-stone-700">
                <Mail size={18} />
              </span>
            </div>
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold border ${
                  health.services.smtp.configured
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                {health.services.smtp.configured ? "SMTP CONFIGURED" : "SMTP UNCONFIGURED"}
              </span>
            </div>
            <p className="text-xs text-stone-500 leading-relaxed">
              {health.services.smtp.configured
                ? "Active SMTP provider credentials loaded in server environment."
                : "Simulation mode active for development. Outbox accessible locally."}
            </p>
          </div>

          {/* Payment Gateway */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Payment Gateway</span>
              <span className="rounded-xl bg-stone-100 p-2 text-stone-700">
                <CreditCard size={18} />
              </span>
            </div>
            <div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold border ${
                  health.services.razorpay.configured
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-amber-50 text-amber-800 border-amber-200"
                }`}
              >
                {health.services.razorpay.configured ? "RAZORPAY CONFIGURED" : "RAZORPAY UNCONFIGURED"}
              </span>
            </div>
            <p className="text-xs text-stone-500 leading-relaxed">
              {health.services.razorpay.configured
                ? "API Key ID and Secret configured for online donation processing."
                : "No active Razorpay credentials detected. Online checkout disabled."}
            </p>
          </div>

          {/* Server Uptime */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500">Uptime</span>
              <span className="rounded-xl bg-stone-100 p-2 text-stone-700">
                <Clock size={18} />
              </span>
            </div>
            <p className="text-2xl font-bold text-stone-900">
              {Math.floor(health.uptimeSeconds / 60)} minutes
            </p>
            <p className="text-xs text-stone-500">
              Last checked at {new Date(health.timestamp).toLocaleTimeString()}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
