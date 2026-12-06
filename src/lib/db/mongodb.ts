import mongoose from "mongoose";
import { getServerEnv } from "../env/server.ts";

/**
 * Global cache for Mongoose connection to prevent multiple connections
 * during Next.js development hot reloads.
 */

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __mongoose: MongooseCache | undefined;
}

const cached: MongooseCache = global.__mongoose ?? { conn: null, promise: null };

if (!global.__mongoose) {
  global.__mongoose = cached;
}

/**
 * Returns a cached Mongoose connection. Creates a new connection only if
 * one does not already exist. Safe for Next.js hot-reload in development.
 */
export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const env = getServerEnv();

    cached.promise = mongoose
      .connect(env.MONGODB_URI, {
        bufferCommands: false,
      })
      .then((m) => {
        console.log("✅ MongoDB connected successfully");
        return m;
      })
      .catch((error) => {
        cached.promise = null;
        console.error("❌ MongoDB connection failed:", (error as Error).message);
        throw error;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}

/**
 * Returns the current Mongoose connection state as a human-readable string.
 */
export function getConnectionStatus(): string {
  const state = mongoose.connection.readyState;
  const states: Record<number, string> = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return states[state] ?? "unknown";
}
