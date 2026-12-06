import { NextResponse } from "next/server";
import { devEmailOutbox } from "@/lib/email/email-service";
import { getServerEnv } from "@/lib/env";


/**
 * GET /api/dev/email-outbox
 * Development-only inspection endpoint to view captured verification and reset links.
 * Strictly disabled (404) in production.
 */
export async function GET() {
  const env = getServerEnv();

  if (env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      success: true,
      mode: "development",
      count: devEmailOutbox.length,
      outbox: [...devEmailOutbox].reverse(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}

/**
 * DELETE /api/dev/email-outbox
 * Development-only utility to clear the in-memory outbox (useful during testing).
 * Strictly disabled (404) in production.
 */
export async function DELETE() {
  const env = getServerEnv();

  if (env.NODE_ENV === "production") {
    return NextResponse.json(
      { success: false, message: "Not found" },
      { status: 404 }
    );
  }

  devEmailOutbox.length = 0;

  return NextResponse.json({
    success: true,
    message: "Development outbox cleared",
  });
}
