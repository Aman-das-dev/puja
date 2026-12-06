# PujaSphere

**One Platform. Every Puja. Every Community.**

PujaSphere is a universal Puja and festival management platform designed for committees, communities, and organizers of all traditions. It provides modern tools for managing memberships, volunteers, events, donations, and digital ID cards — all in one place.

---

## Technology Stack

| Technology | Purpose |
|------------|---------|
| [Next.js](https://nextjs.org/) 16 (App Router) | React framework with Server Components & Turbopack |
| [TypeScript](https://www.typescriptlang.org/) 5 | Type-safe JavaScript (Strict Mode) |
| [Tailwind CSS](https://tailwindcss.com/) v4 | Festival-inspired design system tokens |
| [MongoDB](https://www.mongodb.com/) + [Mongoose](https://mongoosejs.com/) | Database, ODM, and session store |
| [Zod](https://zod.dev/) | Runtime schema & environment validation |
| [bcryptjs](https://github.com/dcodeIO/bcrypt.js) | Password hashing with cost factor 12 |
| [Nodemailer](https://nodemailer.com/) | Configurable SMTP email delivery |
| [Lucide React](https://lucide.dev/) | Icon library |
| [Node.js Test Runner](https://nodejs.org/api/test.html) | Automated test suite |

---

## Current Architecture & Completed Phases

### Phase 1: Project Foundation (Completed)
- Next.js App Router scaffold with TypeScript strict mode.
- Tailwind CSS v4 design system with Indian festival palette (deep maroon, warm gold, off-white/cream).
- Responsive landing page supporting all Puja categories (Durga, Saraswati, Ganesh, Kali, Lakshmi, and custom festivals).
- Reusable UI component library (`Button`, `SectionHeading`, `FeatureCard`, `PujaCategoryCard`, `Navbar`, `Footer`).
- Mongoose connection caching across Next.js development hot-reloads.
- Health-check API endpoint (`GET /api/health`).
### Phase 2: Secure Authentication, Registration & Authorization (Completed)
- **User Registration**: Support for 3 distinct public categories (`COMMITTEE_MEMBER`, `VOLUNTEER`, `DONOR`).
- **Role-Based Access Control (RBAC)**: Enforces `USER` role for all public registrations. Privileged roles (`SUPER_ADMIN`) cannot be chosen publicly.
- **Password Security**: Bcrypt hashing with 12 salt rounds, minimum 12-character policy, no plaintext logging.
- **Database-Backed Sessions**: Opaque 32-byte cryptographically secure session tokens; only SHA-256 hashes are persisted in MongoDB. Issued via `HttpOnly`, `Secure` (production), `SameSite=Lax` cookies.
- **Single-Use Cryptographic Tokens**: Time-limited (30 min) tokens for email verification and password reset; stored hashed in MongoDB and atomically consumed.
- **Account Verification Lifecycle**: New accounts begin as `PENDING_EMAIL_VERIFICATION`; verified accounts transition to `ACTIVE`; suspended accounts (`SUSPENDED`) are strictly blocked.
- **Anti-Enumeration Protection**: Registration, resend-verification, and forgot-password endpoints return consistent generic messages to prevent user enumeration.
- **Distributed Rate Limiting**: MongoDB-backed rate limiter with in-memory fallback protecting all auth endpoints against brute-force and credential stuffing.

### Phase 3: Multi-Committee Workspaces & Tenant Isolation (Completed)
- **Multi-Tenant Architecture**: Multiple independent Puja committees coexist within the same application without cross-tenant data bleed.
- **Committee Data Model**: Rich, validated schema supporting standard and custom festivals (Durga, Saraswati, Ganesh, Kali, Lakshmi, Jagannath Rath Yatra, Diwali, Holi, and Other), location, contact info, and unique URL-safe slugs with collision protection.
- **Committee-Scoped Membership Model**: Independent `CommitteeMembership` schema binding users to committees with roles (`COMMITTEE_ADMIN`, `FINANCE_MANAGER`, `VOLUNTEER_COORDINATOR`, `COMMITTEE_MEMBER`, `VOLUNTEER`, `DONOR`) and statuses (`ACTIVE`, `PENDING`, `SUSPENDED`, `REVOKED`).
- **Separation of Global & Committee Roles**: Creator is automatically granted `COMMITTEE_ADMIN` in the new committee while their global account role remains strictly `USER`. Compound unique index on `{ userId, committeeId }` prevents duplicate memberships.
- **Safe Workspace Creation**: Eligible (authenticated, verified, active) users create workspaces atomically with creator admin provisioning, automatic fallback compensation, and rate limiting.
- **Tenant Isolation & Server-Side Authorization**: Centralized authorization helpers (`requireCommitteeMembership`, `requireCommitteeAdmin`) ensure users can never access, list, or modify workspaces they are not active members of.
- **Workspace UI**: Dedicated directory (`/workspaces`), creation flow (`/workspaces/new`), workspace overview (`/workspaces/[slug]`), and admin-only settings (`/workspaces/[slug]/settings`) following the deep maroon and warm gold PujaSphere design system.
- **Audit Logging**: Sensitive actions (`WORKSPACE_CREATED`, `WORKSPACE_SETTINGS_UPDATED`, `WORKSPACE_ACCESS_DENIED`) are recorded to an `AuditLog` collection with actor ID and safe metadata without sensitive secrets.
- **Automated Tests**: 77 automated tests passing across 6 test suites, verifying multi-tenant isolation, permission scoping, and regression safety.

### Phase 4: Membership Management & Digital ID Cards (Completed)
- **Membership Application Workflow**: Committee-scoped applications (`/workspaces/[slug]/apply`) for authenticated, verified users with Zod schema validation and duplicate prevention.
- **Administrator Review Queue**: Dedicated admin queue (`/workspaces/[slug]/members/applications`) allowing only authorized `COMMITTEE_ADMIN` users to review, approve, or reject applications.
- **Strict Role Elevation Protections**: Self-approval is strictly rejected. Ordinary members receive only the `COMMITTEE_MEMBER` role upon approval; applicants cannot assign themselves administrative privileges.
- **Unique Membership Number Generation**: Concurrency-safe, committee-configurable numbering in the format `<PREFIX>-<YEAR>-M-####` (e.g. `CDP-2026-M-0001`) backed by atomic counter increments (`MembershipSequence`).
- **Committee Member Roster**: Committee-isolated member roster (`/workspaces/[slug]/members`) with search, status filtering, and member card actions.
- **Personal Membership Dashboard**: Centralized passes dashboard (`/memberships`) allowing users to view all their approved festival passes across committees.
- **Digital Membership Cards**: Responsive, gold-and-maroon festival cards featuring member identity, committee festival details, issue dates, and embedded QR codes.
- **Privacy-Preserving QR Verification**: Public verification route (`/verify/membership/[token]`) using 32-byte cryptographically secure random tokens. Database stores only SHA-256 hashes. Zero PII leakage (no email, phone, address, or administrative secrets returned).
- **PDF Membership Card Downloads**: Native vector PDF passes generated with `pdfkit` (`GET /api/memberships/[membershipId]/card`), restricted strictly to the card owner or committee administrator.
- **Email Notifications**: Asynchronous notifications dispatched for application submission, approval, and rejection with mock dev console delivery.
- **Audit Logging**: Comprehensive audit events (`MEMBERSHIP_APPLICATION_SUBMITTED`, `MEMBERSHIP_APPLICATION_APPROVED`, `MEMBERSHIP_APPLICATION_REJECTED`, `MEMBERSHIP_CARD_DOWNLOADED`) recorded without logging sensitive secrets or raw tokens.
- **Automated Tests**: 106 automated tests passing across 7 test suites, verifying tenant isolation, concurrent sequence safety, QR privacy, and authorization rules.

### Phase 5: Puja & Event Management System (Completed)
- **Event & Ceremony Management Model**: Committee-scoped `Event` model supporting title, URL-friendly unique slug, rich description, event type (`PUJA_CEREMONY`, `FESTIVAL`, `CULTURAL_PROGRAM`, `PROCESSION`, `COMMUNITY_MEETING`, `WORKSHOP`, `ANNOUNCEMENT`, `OTHER`), festival type (Durga Puja, Saraswati, Ganesh, Kali, Lakshmi, Jagannath Rath Yatra, Diwali, Holi, and Custom), custom festival name, start & end date-times with timezone configuration, venue details with optional map URLs, cover image, visibility (`PUBLIC`, `COMMITTEE_ONLY`), and lifecycle status (`DRAFT`, `PUBLISHED`, `CANCELLED`, `COMPLETED`).
- **Strict Tenant Isolation & Server Authorization**: `requireEventAdmin` helper ensures only verified `COMMITTEE_ADMIN` or global `SUPER_ADMIN` can create, modify, publish, cancel, complete, or delete events. Cross-committee reads and mutations are rejected with 403/404.
- **Interactive Calendar & Daily Schedule**: Fully interactive monthly calendar grid with previous/next month navigation, "Today" jumper, event indicators, and an interactive daily schedule timeline breaking down ceremonies chronologically.
- **Event Management Dashboard**: Dedicated workspace route (`/workspaces/[slug]/events`) featuring live search, festival filter, event type filter, publication status filter, list/calendar view switching, and direct schedule actions.
- **Public Festival Ceremony Pages**: Clean, high-performance public landing page (`/events/[eventSlug]`) for published ceremonies with structured venue and schedule details, Google Maps linking, and metadata tags. Drafts and private committee-only events are strictly guarded against unauthorized viewing.
- **Collision-Resistant Event Slugs**: Automated slug generator appending cryptographic suffixes if slug collisions occur within a workspace.
- **Complete Audit Trail**: Action logging for `EVENT_CREATED`, `EVENT_UPDATED`, `EVENT_PUBLISHED`, `EVENT_CANCELLED`, `EVENT_COMPLETED`, and `EVENT_DELETED` capturing actor, target committee, and metadata diffs.
- **Automated Test Coverage**: 133 automated tests passing across 8 test suites, validating authorization, tenant isolation, public privacy, audit logging, input validation, and date integrity.

---

## Prerequisites

- **Node.js** 20.x or 24.x
- **npm** 9 or later
- **MongoDB** (local MongoDB instance running on port 27017 or a [MongoDB Atlas](https://www.mongodb.com/atlas) connection URI)

---

## Environment Configuration

Copy the example environment file:

```powershell
Copy-Item .env.example .env.local
```

Configure your `.env.local`:

```env
# MongoDB Connection String (Required)
MONGODB_URI=mongodb://localhost:27017/pujasphere

# Application Mode
NODE_ENV=development

# Application Base URL (Used for absolute email links)
APP_URL=http://localhost:3000

# Session Configuration
SESSION_COOKIE_NAME=pujasphere_session
SESSION_TTL_HOURS=72

# Token Lifespans (minutes)
VERIFICATION_TOKEN_TTL_MINUTES=30
PASSWORD_RESET_TOKEN_TTL_MINUTES=30

# Rate Limiting
AUTH_RATE_LIMIT_WINDOW_SECONDS=60
AUTH_RATE_LIMIT_MAX_ATTEMPTS=5

# SMTP Email Configuration (Optional in local development)
# In development, if SMTP is omitted, verification links are printed to the console
# and stored in the development email outbox.
# SMTP_HOST=smtp.example.com
# SMTP_PORT=587
# SMTP_USER=smtp-username
# SMTP_PASSWORD=smtp-password
EMAIL_FROM=PujaSphere <noreply@pujasphere.org>
```

> **Security Note:** Never commit `.env.local` to Git. The `.gitignore` file excludes it by default.

---

## Installation & Commands

### 1. Install Dependencies
```powershell
npm install
```

### 2. Start Development Server
```powershell
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Run Automated Tests
```powershell
npm test
```
Executes all unit and integration tests (validation, password security, token hashing, role and account status enforcement).

### 4. Run Linting
```powershell
npm run lint
```

### 5. Type Checking
```powershell
npx tsc --noEmit
```

### 6. Production Build
```powershell
npm run build
npm start
```

---

## Registration Categories & Role Architecture

| Category | Description | Phase 2 Scope |
|---|---|---|
| **Committee Member Applicant** | Community members applying to join festival planning. | Creates unverified account with `globalRole: USER`. Committee assignment and review occur in Phase 3. |
| **Volunteer Applicant** | Individuals offering volunteer assistance during festivals. | Creates unverified account with `globalRole: USER`. Shift coordination and roster approval occur in later phases. |
| **Donor** | Community contributors registering for donation tracking. | Creates unverified account with `globalRole: USER`. No donation or payment transaction is initiated at registration. |

### Global Roles
- `USER` — Standard role assigned to all public sign-ups.
- `SUPER_ADMIN` — System-wide administrator.

> **Creating the First Administrator:**
> Public registration intentionally forbids selecting administrative roles. The initial `SUPER_ADMIN` must be provisioned directly in the database (or via an internal CLI migration script) in a controlled deployment environment.

---

## API Endpoints

### Authentication & Account APIs
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Registers an applicant in one of the 3 categories. Dispatches verification email. |
| `POST` | `/api/auth/login` | Authenticates email + password. Issues secure HTTP-only session cookie. |
| `POST` | `/api/auth/logout` | Revokes the database session and clears the session cookie. |
| `GET` | `/api/auth/me` | Returns sanitized safe profile of currently authenticated user. |
| `POST` | `/api/auth/verify-email` | Atomically consumes a verification token and activates the account. |
| `POST` | `/api/auth/resend-verification` | Issues a new verification link (anti-enumeration response). |
| `POST` | `/api/auth/forgot-password` | Issues a password recovery link (anti-enumeration response). |
| `POST` | `/api/auth/reset-password` | Resets password, consumes token, and revokes all active sessions. |
| `GET` | `/api/health` | Read-only system and database readiness check. |

### Workspace & Committee APIs (Phase 3)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/workspaces` | Lists all active workspaces where the current verified user holds an active membership. |
| `POST` | `/api/workspaces` | Atomically provisions a new committee workspace and assigns the creator `COMMITTEE_ADMIN`. |
| `GET` | `/api/workspaces/[slug]` | Retrieves details and current user role for an authorized committee workspace. |
| `PATCH` | `/api/workspaces/[slug]` | Updates permitted workspace profile and settings (`COMMITTEE_ADMIN` only). |

### Membership & Digital ID APIs (Phase 4)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/workspaces/[slug]/membership-applications` | Submit a membership application for a committee workspace |
| `GET` | `/api/workspaces/[slug]/membership-applications` | List applications in review queue (`COMMITTEE_ADMIN` only) |
| `GET` | `/api/workspaces/[slug]/membership-applications/[applicationId]` | Retrieve a specific application (`COMMITTEE_ADMIN` only) |
| `PATCH` | `/api/workspaces/[slug]/membership-applications/[applicationId]` | Approve or reject an application (`COMMITTEE_ADMIN` only; self-approval blocked) |
| `GET` | `/api/workspaces/[slug]/members` | View committee-scoped member roster (`COMMITTEE_ADMIN` only) |
| `GET` | `/api/memberships` | List authenticated user's approved digital passes across all committees |
| `GET` | `/api/memberships/[membershipId]` | Retrieve details of an authorized membership pass |
| `GET` | `/api/memberships/[membershipId]/card` | Download official digital membership card in PDF format |
| `GET` | `/api/membership-verification/[token]` | Public, rate-limited QR verification (returns minimal status, zero PII) |

### Event & Ceremony Management APIs (Phase 5)
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/workspaces/[slug]/events` | List committee events with filtering (search, festival, status, type, upcoming) and pagination (`COMMITTEE_MEMBER`+ can view; drafts restricted to managers) |
| `POST` | `/api/workspaces/[slug]/events` | Create a new ceremony or festival event (`COMMITTEE_ADMIN` only) |
| `GET` | `/api/workspaces/[slug]/events/[eventId]` | Retrieve single event details scoped to committee (`COMMITTEE_MEMBER`+; drafts restricted to managers) |
| `PATCH` | `/api/workspaces/[slug]/events/[eventId]` | Update event details, publish, cancel, or complete ceremony (`COMMITTEE_ADMIN` only) |
| `DELETE` | `/api/workspaces/[slug]/events/[eventId]` | Soft-cancel published/completed events or permanently delete drafts (`COMMITTEE_ADMIN` only) |
| `GET` | `/api/events/[eventSlug]` | Public rate-limited ceremony detail page (returns minimal safe public fields; strictly blocks drafts and private events) |

---

## Manual Testing Guide

### 1. User Registration & Email Verification
1. Navigate to [http://localhost:3000/register](http://localhost:3000/register).
2. Choose a category, fill in your details, and submit.
3. In the terminal, find the verification link printed by the dev email handler:
   ```text
   📧 [DEV EMAIL] Verification Link for your-email:
   🔗 http://localhost:3000/verify-email?token=...
   ```
4. Open the link to verify your account.

### 2. Login & Navigation
1. Navigate to [http://localhost:3000/login](http://localhost:3000/login) and log in.
2. Notice the **Workspaces** and **Passes** links in the top navigation bar and dashboard.

### 3. Create a Committee Workspace
1. Click **Workspaces** or go to [http://localhost:3000/workspaces/new](http://localhost:3000/workspaces/new).
2. Enter your committee details:
   - Committee Name (e.g., `Cuttack Durga Puja Samiti`)
   - Description
   - Supported Festivals (select one or multiple: Durga Puja, Saraswati Puja, etc.)
   - City and State (e.g., `Cuttack`, `Odisha`)
3. Click **Create Committee Workspace**.
4. Observe immediate redirect to the new workspace overview at `/workspaces/cuttack-durga-puja-samiti`.
5. Observe your role displayed as **Committee Admin**.

### 4. Committee Workspace Settings
1. As the creator, click **Workspace Settings** or go to `/workspaces/[slug]/settings`.
2. Update the description, pandal address, contact phone, or festival tags.
3. Save changes and observe the updated profile.
4. Notice that slug, ownership, and role cannot be altered by settings updates.

### 5. Multi-Tenant Cross-Access Isolation
1. Register and verify a second user account (`User B`) in a private/incognito window.
2. In User B's session, navigate to `/workspaces`.
3. Notice that User A's committee does **not** appear in User B's workspace list.
4. Attempt direct access to User A's committee: `/workspaces/cuttack-durga-puja-samiti`.
5. Observe that the server strictly rejects the attempt with **Access Denied (403)**.
6. Attempt an API update with User B: `PATCH /api/workspaces/cuttack-durga-puja-samiti`.
7. Observe that the API rejects the request with HTTP 403.
8. User A and User B remain completely isolated tenants.

### 6. Apply for Membership (Applicant Journey)
1. In User B's incognito window, navigate to `/workspaces/cuttack-durga-puja-samiti/apply`.
2. Fill out the application form:
   - Full Name: `Rajesh Sharma`
   - Phone Number: `9876543210`
   - Statement: `Devoted devotee wanting to serve during Durga Puja.`
3. Click **Submit Membership Application**.
4. Observe real-time banner: "Application Submitted - Pending Review".

### 7. Review & Approve Application (Admin Journey)
1. Switch to User A's admin window.
2. Navigate to `/workspaces/cuttack-durga-puja-samiti/members/applications`.
3. Observe Rajesh Sharma's pending application in the queue.
4. Click **Review Application**. Enter an optional review note: "Approved for 2026 Puja celebration".
5. Click **Approve Application**.
6. The application is moved to **Approved** status.
7. Navigate to `/workspaces/cuttack-durga-puja-samiti/members`.
8. Observe Rajesh Sharma in the official **Member Roster** with allocated membership ID `CDP-2026-M-0001`.

### 8. Digital Card, QR Verification & PDF Download
1. Switch to User B's window and navigate to [http://localhost:3000/memberships](http://localhost:3000/memberships) (or click **Passes** in the navbar).
2. Observe the generated **Digital Membership Card** rendered in deep maroon and warm gold with:
   - Member Name and unique sequential ID
   - Committee and Festival Category
   - Issue timestamp and active badge
   - Scannable QR code
3. Click **Download PDF Card**. Verify that a vector PDF document `pujasphere-card-CDP-2026-M-0001.pdf` downloads immediately.
4. Click **Verify QR Link** or visit `/verify/membership/[token]`.
5. Verify the public verification page shows an active verification badge with committee name and membership number, while keeping all sensitive PII (email, phone, address) private.

### 9. Schedule Ceremony & Manage Events (Phase 5)
1. In User A's admin workspace, navigate to `/workspaces/cuttack-durga-puja-samiti/events`.
2. Click **Schedule Ceremony** or navigate to `/workspaces/cuttack-durga-puja-samiti/events/new`.
3. Fill out the Ceremony Form:
   - Title: `Maha Ashtami Kumari Puja & Sandhi Puja`
   - Festival: `Durga Puja`
   - Event Type: `Puja Ceremony`
   - Start Date & Time: `2026-10-18 09:30 AM`
   - End Date & Time: `2026-10-18 12:45 PM`
   - Time Zone: `Asia/Kolkata`
   - Venue Name: `Chandi Mandir Pandal`
   - Venue Address: `Chandi Chowk, Cuttack, Odisha 753001`
   - Visibility: `Public Event`
   - Status: `Published`
4. Submit the form. Notice immediate redirection to the ceremony detail page `/workspaces/cuttack-durga-puja-samiti/events/[eventId]`.
5. Observe the live **Public Event Link** pointing to `/events/[eventSlug]`.

### 10. Interactive Calendar, Daily Schedule & Public Pages (Phase 5)
1. Return to the Events Dashboard at `/workspaces/cuttack-durga-puja-samiti/events`.
2. Toggle from **List View** to **Calendar View**.
3. Observe the scheduled event rendered on its calendar date cell.
4. Click the date to view the **Daily Schedule** timeline showing all ceremonies scheduled for that date chronologically.
5. In an incognito / logged-out window, open the public event link: `http://localhost:3000/events/maha-ashtami-kumari-puja-sandhi-puja`.
6. Verify the public ceremony card renders with:
   - Festive title, festival badge, and ceremony type
   - Formatted start and end times in `Asia/Kolkata`
   - Venue name, address, and Google Maps directions link
   - Safe committee host credit
   - Zero private member data or internal audit logs leaked
7. Verify that creating a `Draft` or `Committee-Only` event strictly returns a 404 on the public route `/events/[draftSlug]`.

---

## Features Deferred to Later Phases (Do Not Implement Yet)

- Volunteer applications, shift assignment, attendance tracking, and volunteer scheduling (Phase 6)
- Online donations, payment gateways (Razorpay/Stripe), 80G tax receipts, and donor ledgers (Phase 6)
- Financial ledgers, expense tracking, income categorization, and balance sheets (Phase 7)
- Ticket sales, paid prasadam bookings, and entry pass scanning (Phase 7)

