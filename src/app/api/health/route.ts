import { NextResponse } from "next/server";
import { connectToDatabase, getConnectionStatus } from "@/lib/db";

/**
 * GET /api/health
 *
 * Returns a structured JSON response indicating the application is running.
 * If a database connection exists, reports its status without exposing
 * credentials, connection strings, or internal details.
 *
 * This endpoint is read-only and never mutates data.
 */
export async function GET() {
  await connectToDatabase().catch(() => {});

  const now = new Date().toISOString();

  const response = {
    status: "ok",
    timestamp: now,
    service: "PujaSphere",
    version: "0.1.0",
    database: {
      status: getConnectionStatus(),
    },
  };

  return NextResponse.json(response, { status: 200 });
}
