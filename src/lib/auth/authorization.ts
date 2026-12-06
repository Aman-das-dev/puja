import { getAuthenticatedContext } from "./session";
import type { SafeUser, GlobalRole } from "@/types";

export class AuthError extends Error {
  statusCode: number;
  status: number;

  constructor(message: string, statusCode = 401) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
    this.status = statusCode;
  }
}

/**
 * Returns the currently authenticated SafeUser, or null if unauthenticated.
 */
export async function getCurrentUser(): Promise<SafeUser | null> {
  const context = await getAuthenticatedContext();
  return context ? context.user : null;
}

/**
 * Enforces that a valid session exists. Throws 401 if unauthenticated.
 */
export async function requireAuthenticatedUser(): Promise<SafeUser> {
  const user = await getCurrentUser();

  if (!user) {
    throw new AuthError("Authentication required to access this resource", 401);
  }

  if (user.accountStatus === "SUSPENDED") {
    throw new AuthError("Your account has been suspended", 403);
  }

  return user;
}

/**
 * Enforces that the authenticated user has verified their email address.
 * Throws 403 if unverified.
 */
export async function requireVerifiedUser(): Promise<SafeUser> {
  const user = await requireAuthenticatedUser();

  if (
    user.accountStatus === "PENDING_EMAIL_VERIFICATION" ||
    !user.emailVerifiedAt
  ) {
    throw new AuthError(
      "Email verification is required before accessing this feature",
      403
    );
  }

  return user;
}

/**
 * Enforces role-based access control (RBAC) on the server.
 * Throws 403 if user's global role is not in the allowed list.
 */
export async function requireRole(allowedRoles: GlobalRole[]): Promise<SafeUser> {
  const user = await requireVerifiedUser();

  if (!allowedRoles.includes(user.globalRole)) {
    throw new AuthError(
      "You do not possess the required permissions for this action",
      403
    );
  }

  return user;
}
