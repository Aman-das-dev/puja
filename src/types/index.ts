/** Represents a Puja or festival category shown on the landing page. */
export interface PujaCategory {
  name: string;
  description: string;
  icon: string;
  gradient: string;
}

/** Represents a platform feature shown on the landing page. */
export interface Feature {
  title: string;
  description: string;
  icon: string;
}

/** Represents a workflow step shown on the landing page. */
export interface WorkflowStep {
  step: number;
  title: string;
  description: string;
}

/** Navigation link used in the header and footer. */
export interface NavLink {
  label: string;
  href: string;
}

/** Health-check API response shape. */
export interface HealthResponse {
  status: string;
  timestamp: string;
  service: string;
  version: string;
  database: {
    status: string;
  };
}

/* ================================================================== */
/* Phase 2: Authentication & Authorization Types                      */
/* ================================================================== */

/** Global authorization roles. Public registration always creates USER. */
export type GlobalRole = "SUPER_ADMIN" | "USER";

/** Registration categories for public sign-up. */
export type RegistrationCategory =
  | "COMMITTEE_MEMBER"
  | "VOLUNTEER"
  | "DONOR";

/** Account verification and activation status. */
export type AccountStatus =
  | "PENDING_EMAIL_VERIFICATION"
  | "ACTIVE"
  | "SUSPENDED";

/** Purpose of single-use cryptographically hashed tokens. */
export type TokenPurpose = "EMAIL_VERIFICATION" | "PASSWORD_RESET";

/** Safe user profile returned to the frontend (excludes password hashes, tokens). */
export interface SafeUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  globalRole: GlobalRole;
  registrationCategory: RegistrationCategory;
  accountStatus: AccountStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
  lastLoginAt?: string | null;
}

/** Server-side authenticated user context with session metadata. */
export interface AuthenticatedUserContext {
  user: SafeUser;
  sessionId: string;
}

/** Standard API response envelope. */
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string[]>;
}

/* ================================================================== */
/* Phase 3: Multi-Committee Workspaces & Tenant Isolation Types       */
/* ================================================================== */

/** Configurable festival categories supported by PujaSphere. */
