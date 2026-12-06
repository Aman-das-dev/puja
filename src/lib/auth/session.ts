import { cookies } from "next/headers";
import { connectToDatabase } from "@/lib/db";
import { Session } from "@/models/Session";
import { User } from "@/models/User";
import { generateRandomToken, hashToken } from "./tokens";
import { getServerEnv } from "@/lib/env";
import { toSafeUser } from "./user-sanitize";
import type { AuthenticatedUserContext } from "@/types";

export { toSafeUser };

/**
 * Creates a cryptographically random session token, stores its hash in MongoDB,
 * and sets an HTTP-only secure session cookie.
 */
export async function createSession(userId: string): Promise<string> {
  await connectToDatabase();
  const env = getServerEnv();

  const rawToken = generateRandomToken(32);
  const tokenHash = hashToken(rawToken);

  const expiresAt = new Date(
    Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000
  );

  await Session.create({
    userId,
    tokenHash,
    createdAt: new Date(),
    expiresAt,
    lastUsedAt: new Date(),
    revokedAt: null,
  });

  // Set secure HTTP-only cookie
  const cookieStore = await cookies();
  cookieStore.set(env.SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: env.SESSION_TTL_HOURS * 3600,
  });

  return rawToken;
}

/**
 * Reads and validates the session cookie against MongoDB.
 * Verifies session expiration, revocation, and user account status.
 */
export async function getAuthenticatedContext(): Promise<AuthenticatedUserContext | null> {
  try {
    const env = getServerEnv();
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(env.SESSION_COOKIE_NAME);

    if (!sessionCookie || !sessionCookie.value) {
      return null;
    }

    const rawToken = sessionCookie.value;
    const tokenHash = hashToken(rawToken);

    await connectToDatabase();

    const now = new Date();
    const session = await Session.findOne({
      tokenHash,
      revokedAt: null,
      expiresAt: { $gt: now },
    });

    if (!session) {
      return null;
    }

    const user = await User.findById(session.userId);

    if (!user || user.accountStatus === "SUSPENDED") {
      return null;
    }

    // Update session lastUsedAt periodically
    session.lastUsedAt = now;
    await session.save().catch(() => {});

    return {
      user: toSafeUser(user),
      sessionId: session._id.toString(),
    };
  } catch (error) {
    if (typeof error === "object" && error !== null && "digest" in error) {
      throw error;
    }
    console.warn(
      "⚠️ Session validation encountered an issue:",
      (error as Error).message
    );
    return null;
  }
}

/**
 * Revokes the active session in MongoDB and clears the HTTP-only cookie.
 */
export async function destroySession(): Promise<void> {
  const env = getServerEnv();
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(env.SESSION_COOKIE_NAME);

  if (sessionCookie?.value) {
    const tokenHash = hashToken(sessionCookie.value);
    await connectToDatabase();
    await Session.updateOne(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    ).catch(() => {});
  }

  cookieStore.delete({
    name: env.SESSION_COOKIE_NAME,
    path: "/",
  });
}

/**
 * Revokes all active sessions for a specific user (e.g., on password reset or account suspension).
 */
export async function revokeAllUserSessions(userId: string): Promise<void> {
  await connectToDatabase();
  await Session.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}
