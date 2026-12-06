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
export type FestivalType =
  | "DURGA_PUJA"
  | "SARASWATI_PUJA"
  | "GANESH_PUJA"
  | "KALI_PUJA"
  | "LAKSHMI_PUJA"
  | "RATH_YATRA"
  | "JAGANNATH_RATH_YATRA"
  | "DIWALI"
  | "HOLI"
  | "CUSTOM"
  | "OTHER";

/** Committee workspace lifecycle status. */
export type CommitteeStatus = "ACTIVE" | "SUSPENDED";

/** Committee-scoped roles (separate from global account role). */
export type CommitteeRole =
  | "COMMITTEE_ADMIN"
  | "FINANCE_MANAGER"
  | "VOLUNTEER_COORDINATOR"
  | "COMMITTEE_MEMBER"
  | "VOLUNTEER"
  | "DONOR";

/** Membership lifecycle status within a specific committee. */
export type MembershipStatus = "ACTIVE" | "PENDING" | "SUSPENDED" | "REVOKED";

/** Sanitized Committee data returned to the frontend. */
export interface SafeCommittee {
  id: string;
  name: string;
  slug: string;
  description?: string;
  festivalTypes: FestivalType[];
  customFestivalName?: string;
  logoUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  city: string;
  state: string;
  country: string;
  address?: string;
  createdBy: string;
  status: CommitteeStatus;
  createdAt: string;
  updatedAt: string;
}

/** Sanitized Committee Membership details. */
export interface SafeCommitteeMembership {
  id: string;
  userId: string;
  committeeId: string;
  role: CommitteeRole;
  status: MembershipStatus;
  joinedAt: string;
}

/** Composite view of a workspace available to a specific user. */
export interface UserWorkspace {
  committee: SafeCommittee;
  role: CommitteeRole;
  membershipStatus: MembershipStatus;
  joinedAt: string;
}

/** Action types recorded in workspace audit logs. */
export type AuditLogAction =
  | "WORKSPACE_CREATED"
  | "WORKSPACE_SETTINGS_UPDATED"
  | "WORKSPACE_ACCESS_DENIED"
  | "MEMBERSHIP_APPLICATION_SUBMITTED"
  | "MEMBERSHIP_APPLICATION_APPROVED"
  | "MEMBERSHIP_APPLICATION_REJECTED"
  | "MEMBERSHIP_CARD_DOWNLOADED"
  | "MEMBERSHIP_STATUS_UPDATED"
  | "EVENT_CREATED"
  | "EVENT_UPDATED"
  | "EVENT_PUBLISHED"
  | "EVENT_CANCELLED"
  | "EVENT_COMPLETED"
  | "EVENT_DELETED"
  | "VOLUNTEER_APPLICATION_SUBMITTED"
  | "VOLUNTEER_APPLICATION_APPROVED"
  | "VOLUNTEER_APPLICATION_REJECTED"
  | "VOLUNTEER_ASSIGNED"
  | "VOLUNTEER_UNASSIGNED"
  | "SHIFT_CREATED"
  | "SHIFT_UPDATED"
  | "SHIFT_CANCELLED"
  | "ATTENDANCE_RECORDED"
  | "ATTENDANCE_UPDATED"
  | "DONATION_RECORDED"
  | "DONATION_VERIFIED"
  | "DONATION_REJECTED"
  | "DONATION_CANCELLED"
  | "DONATION_REFUNDED"
  | "RECEIPT_ISSUED"
  | "EXPENSE_RECORDED"
  | "EXPENSE_APPROVED"
  | "EXPENSE_REJECTED"
  | "EXPENSE_CORRECTED"
  | "FINANCIAL_REPORT_EXPORTED"
  | "PAYMENT_ORDER_CREATED"
  | "PAYMENT_VERIFICATION_SUCCEEDED"
  | "PAYMENT_VERIFICATION_FAILED"
  | "PAYMENT_CAPTURE_CONFIRMED"
  | "PAYMENT_FAILED"
  | "PAYMENT_REFUND_REQUESTED"
  | "PAYMENT_REFUND_CONFIRMED"
  | "ANNOUNCEMENT_CREATED"
  | "ANNOUNCEMENT_PUBLISHED"
  | "ANNOUNCEMENT_UPDATED"
  | "ANNOUNCEMENT_CANCELLED"
  | "NOTIFICATION_PREFERENCES_UPDATED"
  | "USER_STATUS_UPDATED"
  | "COMMITTEE_STATUS_UPDATED"
  | "REPORT_EXPORTED"
  | "PLATFORM_SETTINGS_UPDATED";

/** Sanitized Audit Log record. */
export interface SafeAuditLog {
  id: string;
  userId: string;
  committeeId?: string;
  action: AuditLogAction;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: string;
}

/* ================================================================== */
/* Phase 4: Membership Management & Digital ID Cards Types            */
/* ================================================================== */

/** Application lifecycle status for committee membership requests. */
export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN";

/** Approved digital membership status. */
export type MembershipRecordStatus = "ACTIVE" | "SUSPENDED" | "REVOKED" | "EXPIRED";

/** Sanitized Membership Application returned to authorized users. */
export interface SafeMembershipApplication {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  applicationNumber: string;
  fullName: string;
  phone?: string;
  address?: string;
  message?: string;
  status: ApplicationStatus;
  reviewedBy?: string;
  reviewedAt?: string | null;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

/** Sanitized approved Membership Record and Digital Identity. */
export interface SafeMembership {
  id: string;
  userId: string;
  userName?: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  festivalTypes?: FestivalType[];
  applicationId?: string;
  membershipNumber: string;
  role: CommitteeRole;
  status: MembershipRecordStatus;
  issuedAt: string;
  validUntil?: string | null;
  approvedBy: string;
  qrVerificationUrl: string;
  createdAt: string;
}

/** Minimal public verification response (zero PII leakage). */
export interface PublicMembershipVerification {
  valid: boolean;
  status: MembershipRecordStatus;
  memberName: string;
  membershipNumber: string;
  committeeName: string;
  festivalTypes: FestivalType[];
  issuedAt: string;
  validUntil?: string | null;
  verifiedAt: string;
}

/* ================================================================== */
/* Phase 5: Puja & Event Management Types                             */
/* ================================================================== */

export type EventType =
  | "PUJA_CEREMONY"
  | "FESTIVAL"
  | "CULTURAL_PROGRAM"
  | "PROCESSION"
  | "COMMUNITY_MEETING"
  | "WORKSHOP"
  | "ANNOUNCEMENT"
  | "OTHER";

export type EventVisibility = "PUBLIC" | "COMMITTEE_ONLY";

export type EventStatus = "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED";

export interface SafeEvent {
  id: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  title: string;
  slug: string;
  description: string;
  eventType: EventType;
  festivalType: FestivalType;
  customFestivalName?: string;
  startDate: string;
  endDate: string;
  timeZone: string;
  venueName: string;
  venueAddress: string;
  mapUrl?: string;
  coverImageUrl?: string;
  visibility: EventVisibility;
  status: EventStatus;
  createdBy: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicEvent {
  id: string;
  title: string;
  slug: string;
  description: string;
  eventType: EventType;
  festivalType: FestivalType;
  customFestivalName?: string;
  startDate: string;
  endDate: string;
  timeZone: string;
  venueName: string;
  venueAddress: string;
  mapUrl?: string;
  coverImageUrl?: string;
  status: EventStatus;
  committeeName: string;
  committeeSlug: string;
}

/* ================================================================== */
/* Phase 6: Volunteer Management & Shift Scheduling Types             */
/* ================================================================== */

export type VolunteerApplicationStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "WITHDRAWN";

export type VolunteerAssignmentStatus = "ACTIVE" | "INACTIVE" | "COMPLETED";

export type ShiftStatus =
  | "OPEN"
  | "FILLED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type AttendanceStatus =
  | "NOT_MARKED"
  | "PRESENT"
  | "LATE"
  | "ABSENT"
  | "EXCUSED";

export interface SafeVolunteerApplication {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  eventId?: string;
  eventTitle?: string;
  areasOfInterest: string[];
  skills?: string;
  availabilityNotes?: string;
  status: VolunteerApplicationStatus;
  submittedAt: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string | null;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SafeVolunteerAssignment {
  id: string;
  userId: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  eventId?: string;
  eventTitle?: string;
  assignedResponsibility: string;
  notes?: string;
  status: VolunteerAssignmentStatus;
  assignedAt: string;
  assignedBy: string;
  assignedByName?: string;
  endDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SafeShiftAssignment {
  id: string;
  shiftId: string;
  shiftTitle?: string;
  committeeId: string;
  volunteerId: string;
  volunteerName?: string;
  volunteerEmail?: string;
  volunteerPhone?: string;
  status: "ASSIGNED" | "COMPLETED" | "CANCELLED";
  assignedBy: string;
  assignedByName?: string;
  assignedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SafeShift {
  id: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  eventId?: string;
  eventTitle?: string;
  title: string;
  responsibility: string;
  description: string;
  startDate: string;
  endDate: string;
  timeZone: string;
  venue: string;
  requiredVolunteers: number;
  assignedVolunteerIds: string[];
  assignedCount: number;
  status: ShiftStatus;
  createdBy: string;
  createdByName?: string;
  updatedBy?: string;
  assignments?: SafeShiftAssignment[];
  createdAt: string;
  updatedAt: string;
}

export interface SafeShiftAttendance {
  id: string;
  shiftId: string;
  shiftTitle?: string;
  committeeId: string;
  volunteerId: string;
  volunteerName?: string;
  attendanceStatus: AttendanceStatus;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  recordedBy: string;
  recordedByName?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/* ================================================================== */
/* Phase 7: Donations, Receipts & Financial Reports Types             */
/* ================================================================== */

/** Payment methods supported for offline/recorded donations and expenses. */
export type PaymentMethod =
  | "CASH"
  | "UPI"
  | "BANK_TRANSFER"
  | "CHEQUE"
  | "OTHER_OFFLINE"
  | "RAZORPAY_ONLINE";

/** Lifecycle status for committee donations. */
export type DonationStatus =
  | "PENDING_VERIFICATION"
  | "VERIFIED"
  | "REJECTED"
  | "CANCELLED"
  | "REFUNDED";

/** Categories for festival and committee expenses. */
export type ExpenseCategory =
  | "DECORATION"
  | "PRASAD_AND_FOOD"
  | "VENUE"
  | "SOUND_AND_LIGHTING"
  | "LOGISTICS"
  | "UTILITIES"
  | "CLEANING"
  | "SECURITY"
  | "CULTURAL_PROGRAM"
  | "OTHER";

/** Approval status for recorded committee expenses. */
export type ExpenseStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "CORRECTED";

/** Safe Donation representation for API responses. */
export interface SafeDonation {
  id: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  eventId?: string;
  eventTitle?: string;
  donorUserId?: string;
  donorName: string;
  donorEmail?: string;
  donorPhone?: string;
  isAnonymous: boolean;
  amountPaise: number;
  formattedAmount: string;
  currency: string;
  paymentMethod: PaymentMethod;
  purpose: string;
  donationDate: string;
  recordedBy: string;
  recordedByName?: string;
  status: DonationStatus;
  verifiedBy?: string;
  verifiedByName?: string;
  verifiedAt?: string | null;
  receiptNumber?: string | null;
  transactionReference?: string | null;
  internalNotes?: string;
  createdAt: string;
  updatedAt: string;
}

/** Safe Expense representation for API responses. */
export interface SafeExpense {
  id: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  eventId?: string;
  eventTitle?: string;
  expenseReference: string;
  category: ExpenseCategory;
  description: string;
  amountPaise: number;
  formattedAmount: string;
  currency: string;
  paymentMethod: PaymentMethod;
  expenseDate: string;
  recordedBy: string;
  recordedByName?: string;
  status: ExpenseStatus;
  approvedBy?: string;
  approvedByName?: string;
  approvedAt?: string | null;
  documentReference?: string | null;
  internalNotes?: string;
  createdAt: string;
  updatedAt: string;
}

/** Digital Receipt model for verified donations. */
export interface SafeReceipt {
  id: string;
  receiptNumber: string;
  committeeId: string;
  committeeName: string;
  committeeAddress?: string;
  committeeContactEmail?: string;
  committeeContactPhone?: string;
  donationId: string;
  issueDate: string;
  donorName: string;
  amountPaise: number;
  formattedAmount: string;
  currency: string;
  paymentMethod: PaymentMethod;
  purpose: string;
  eventName?: string;
  status: "ISSUED" | "CANCELLED";
  taxDeductible: boolean;
  taxExemptionNote?: string;
}

/** Committee Financial Summary with explicit precision and calculation policies. */
export interface FinanceSummary {
  currency: string;
  totalVerifiedDonationsPaise: number;
  totalVerifiedDonationsFormatted: string;
  pendingDonationsPaise: number;
  pendingDonationsFormatted: string;
  totalApprovedExpensesPaise: number;
  totalApprovedExpensesFormatted: string;
  pendingExpensesPaise: number;
  pendingExpensesFormatted: string;
  netVerifiedBalancePaise: number;
  netVerifiedBalanceFormatted: string;
  donationCount: number;
  expenseCount: number;
  collectionsByPaymentMethod: {
    method: PaymentMethod;
    amountPaise: number;
    count: number;
    formattedAmount: string;
  }[];
  donationsByEvent: {
    eventId?: string;
    eventTitle: string;
    amountPaise: number;
    count: number;
    formattedAmount: string;
  }[];
  expensesByCategory: {
    category: ExpenseCategory;
    amountPaise: number;
    count: number;
    formattedAmount: string;
  }[];
  calculationDisclaimer: string;
}

/* ================================================================== */
/* Phase 8: Online Donations & Razorpay Integration Types             */
/* ================================================================== */

/** Payment status lifecycle across gateway and webhook reconciliation. */
export type PaymentTransactionStatus =
  | "CREATED"
  | "PENDING"
  | "AUTHORIZED"
  | "CAPTURED"
  | "FAILED"
  | "CANCELLED"
  | "REFUND_PENDING"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";

/** Sanitized Payment Transaction returned to client. */
export interface SafePaymentTransaction {
  id: string;
  committeeId: string;
  donationId: string;
  provider: "RAZORPAY";
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  amountPaise: number;
  formattedAmount: string;
  currency: string;
  status: PaymentTransactionStatus;
  failureCode?: string;
  failureMessage?: string;
  refundId?: string;
  refundAmountPaise?: number;
  refundedAt?: string | null;
  capturedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Client payload for Razorpay order initiation. */
export interface CreateRazorpayOrderPayload {
  committeeSlug: string;
  amount: number | string;
  currency?: string;
  purpose?: string;
  eventId?: string;
  donorName: string;
  donorEmail?: string;
  donorPhone?: string;
  isAnonymous?: boolean;
  idempotencyKey?: string;
}

/** Server response returning Razorpay Checkout parameters. */
export interface RazorpayOrderInitData {
  orderId: string;
  donationId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  committeeName: string;
  committeeSlug: string;
  purpose: string;
  donorName: string;
  donorEmail?: string;
  donorPhone?: string;
}

/** Verification response from server. */
export interface RazorpayVerifyResult {
  donationId: string;
  orderId: string;
  paymentId: string;
  status: PaymentTransactionStatus;
  receiptNumber?: string;
  receiptUrl?: string;
}

/* ================================================================== */
/* Phase 9: Notifications & Communication Center Types                */
/* ================================================================== */

/** Notification categories. */
export type NotificationCategory =
  | "ACCOUNT"
  | "MEMBERSHIP"
  | "EVENT"
  | "VOLUNTEER"
  | "DONATION"
  | "PAYMENT"
  | "ANNOUNCEMENT"
  | "SYSTEM";

/** User Notification Preferences. */
export interface SafeNotificationPreference {
  id: string;
  userId: string;
  eventAnnouncements: boolean;
  volunteerUpdates: boolean;
  committeeAnnouncements: boolean;
  emailNotifications: boolean;
  updatedAt: string;
}

/** Sanitized Notification returned to client. */
export interface SafeNotification {
  id: string;
  recipientUserId: string;
  committeeId?: string;
  committeeName?: string;
  committeeSlug?: string;
  category: NotificationCategory;
  title: string;
  message: string;
  read: boolean;
  destinationPath?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

/** Announcement publication status. */
export type AnnouncementStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED" | "CANCELLED";

/** Announcement target audience. */
export type AnnouncementAudience = "ALL_MEMBERS" | "VOLUNTEERS" | "PUBLIC";

/** Sanitized Committee Announcement. */
export interface SafeAnnouncement {
  id: string;
  committeeId: string;
  committeeName?: string;
  committeeSlug?: string;
  authorUserId: string;
  authorName?: string;
  title: string;
  message: string;
  status: AnnouncementStatus;
  targetAudience: AnnouncementAudience;
  publishedAt?: string | null;
  expiresAt?: string | null;
  destinationPath?: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ================================================================== */
/* Phase 10: Analytics, Reporting & Platform Administration Types     */
/* ================================================================== */

/** Committee analytics summary payload. */
export interface CommitteeAnalyticsData {
  committee: {
    id: string;
    name: string;
    slug: string;
  };
  members: {
    total: number;
    active: number;
    pending: number;
  };
  volunteers: {
    approvedVolunteers: number;
    totalShifts: number;
    completedShifts: number;
    attendedAssignments: number;
  };
  events: {
    total: number;
    upcoming: number;
    completed: number;
    cancelled: number;
  };
  finances: {
    verifiedDonationsPaise: number;
    pendingDonationsPaise: number;
    refundedDonationsPaise: number;
    approvedExpensesPaise: number;
    pendingExpensesPaise: number;
    netRecordedBalancePaise: number;
    formattedVerifiedDonations: string;
    formattedPendingDonations: string;
    formattedApprovedExpenses: string;
    formattedPendingExpenses: string;
    formattedNetBalance: string;
    isFinancialModuleActive: boolean;
  };
  recentActivity: Array<{
    id: string;
    action: string;
    actorName?: string;
    actorEmail?: string;
    timestamp: string;
    metadata?: Record<string, unknown>;
  }>;
}

/** Platform-wide administration analytics payload for SUPER_ADMIN. */
export interface PlatformAnalyticsData {
  users: {
    total: number;
    active: number;
    suspended: number;
    pendingVerification: number;
  };
  committees: {
    total: number;
    active: number;
    suspended: number;
  };
  memberships: {
    total: number;
    active: number;
  };
  events: {
    total: number;
    published: number;
  };
  finances: {
    totalVerifiedDonationsPaise: number;
    totalApprovedExpensesPaise: number;
    formattedTotalDonations: string;
    formattedTotalExpenses: string;
  };
  recentActivity: Array<{
    id: string;
    action: string;
    timestamp: string;
    userEmail?: string;
    committeeName?: string;
    metadata?: Record<string, unknown>;
  }>;
}

/** Detailed system health response for authenticated administrators. */
export interface DetailedSystemHealth {
  status: "healthy" | "degraded" | "unhealthy";
  timestamp: string;
  service: string;
  version: string;
  uptimeSeconds: number;
  environment: string;
  database: {
    status: "connected" | "disconnected";
    pingMs?: number;
  };
  services: {
    smtp: {
      configured: boolean;
      status: "configured" | "unconfigured";
    };
    razorpay: {
      configured: boolean;
      status: "configured" | "unconfigured";
    };
  };
}

/** Supported committee report types. */
export type ReportType = "members" | "events" | "volunteers" | "finance";

