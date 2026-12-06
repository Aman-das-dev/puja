import { connectToDatabase } from "@/lib/db";
import { RateLimit } from "@/models/RateLimit";
import { getServerEnv } from "@/lib/env";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfterSeconds: number;
}

// In-memory fallback if database operation fails
const memoryStore = new Map<string, { count: number; resetAt: number }>();

/**
 * Checks and records an action attempt against rate limits.
 * Uses MongoDB for shared state across instances with safe in-memory fallback.
 */
export async function checkRateLimit(
  key: string,
  maxAttempts?: number,
  windowSeconds?: number
): Promise<RateLimitResult> {
  const env = getServerEnv();
  const limit = maxAttempts ?? env.AUTH_RATE_LIMIT_MAX_ATTEMPTS;
  const windowSec = windowSeconds ?? env.AUTH_RATE_LIMIT_WINDOW_SECONDS;
  const now = new Date();
  const resetAtDate = new Date(now.getTime() + windowSec * 1000);

  try {
    await connectToDatabase();

    // 1. Try to atomically increment an existing active window
    let record = await RateLimit.findOneAndUpdate(
      { key, resetAt: { $gt: now } },
      { $inc: { count: 1 } },
      { returnDocument: "after" }
    );

    // 2. If no active window exists (first request or expired), start a new window
    if (!record) {
      record = await RateLimit.findOneAndUpdate(
        { key },
        {
          $set: { count: 1, resetAt: resetAtDate },
        },
        { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
      );
    }

    if (!record) {
      throw new Error("Could not create or update rate limit record");
    }

    if (record.count > limit) {
      const retryAfter = Math.max(
        1,
        Math.ceil((record.resetAt.getTime() - now.getTime()) / 1000)
      );
      return {
        allowed: false,
        remaining: 0,
        resetAt: record.resetAt,
        retryAfterSeconds: retryAfter,
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, limit - record.count),
      resetAt: record.resetAt,
      retryAfterSeconds: 0,
    };
  } catch (error) {
    console.warn(
      "⚠️ MongoDB rate limit check failed, falling back to in-memory store:",
      (error as Error).message
    );

    // In-memory fallback
    const memRecord = memoryStore.get(key);
    const nowMs = Date.now();

    if (!memRecord || memRecord.resetAt <= nowMs) {
      memoryStore.set(key, { count: 1, resetAt: nowMs + windowSec * 1000 });
      return {
        allowed: true,
        remaining: limit - 1,
        resetAt: new Date(nowMs + windowSec * 1000),
        retryAfterSeconds: 0,
      };
    }

    if (memRecord.count >= limit) {
      const retryAfter = Math.max(
        1,
        Math.ceil((memRecord.resetAt - nowMs) / 1000)
      );
      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(memRecord.resetAt),
        retryAfterSeconds: retryAfter,
      };
    }

    memRecord.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - memRecord.count),
      resetAt: new Date(memRecord.resetAt),
      retryAfterSeconds: 0,
    };
  }
}
