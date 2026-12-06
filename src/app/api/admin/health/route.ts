import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectToDatabase, getConnectionStatus } from "@/lib/db";
import { requireSuperAdmin, AuthError } from "@/lib/auth";
import { getServerEnv } from "@/lib/env";
import type { DetailedSystemHealth, ApiResponse } from "@/types";

export const dynamic = "force-dynamic";
export const instant = false;

export async function GET() {
  try {
    await requireSuperAdmin();
    await connectToDatabase().catch(() => {});

    const env = getServerEnv();

    let dbPingMs = 0;
    let dbStatus: "connected" | "disconnected" =
      getConnectionStatus() === "connected" ? "connected" : "disconnected";

    if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
      const start = Date.now();
      try {
        await mongoose.connection.db.admin().ping();
        dbPingMs = Date.now() - start;
      } catch {
        dbStatus = "disconnected";
      }
    } else {
      dbStatus = "disconnected";
    }

    const smtpConfigured = Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD);
    const razorpayConfigured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

    const overallStatus: "healthy" | "degraded" | "unhealthy" =
      dbStatus === "connected" ? "healthy" : "unhealthy";

    const data: DetailedSystemHealth = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      service: "PujaSphere",
      version: "0.1.0",
      uptimeSeconds: Math.floor(process.uptime()),
      environment: env.NODE_ENV,
      database: {
        status: dbStatus,
        pingMs: dbPingMs,
      },
      services: {
        smtp: {
          configured: smtpConfigured,
          status: smtpConfigured ? "configured" : "unconfigured",
        },
        razorpay: {
          configured: razorpayConfigured,
          status: razorpayConfigured ? "configured" : "unconfigured",
        },
      },
    };

    return NextResponse.json<ApiResponse<DetailedSystemHealth>>({
      success: true,
      message: "Detailed system health diagnostic",
      data,
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json<ApiResponse>({ success: false, message: err.message }, { status: err.statusCode });
    }
    return NextResponse.json<ApiResponse>({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
