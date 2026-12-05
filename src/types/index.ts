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
