# Event Ticket Booking System

A full-stack Event Ticket Booking System built with **NestJS**, **TypeScript (ESM)**, **PostgreSQL**, **Sequelize**, **Zod**, and **Vitest** on the backend, and **React**, **TypeScript**, **Tailwind CSS**, **Axios**, and **Zod** on the frontend.

---

## 1. Project Overview

The system enables users to register and verify their email via a 6-digit OTP (59-second validity), log in securely with `HttpOnly` cookie-based JWT access tokens and rotating opaque refresh tokens (single active session per user), discover upcoming events using unified search, filters, and server-side pagination, book tickets with concurrency-safe seat locking, cancel bookings before an event starts, and manage their profile and password.

Administrators (`ADMIN` role) have access to a dedicated Admin Events Management Panel (`/admin/events`) to create events (with backend-generated `EVT-YYYYMMDD-001` codes), edit event details, increment available seats, and soft-delete events (which automatically cancels associated confirmed bookings).

---

## 2. Project Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── config/
│   │   └── config.cjs                    # Sequelize CLI config loading backend/.env
│   ├── migrations/                       # Executed PostgreSQL migrations (6 files)
│   │   ├── 20261211172000-create-users-table.cjs
│   │   ├── 20261211172001-create-otps-table.cjs
│   │   ├── 20261211172002-create-user-sessions-table.cjs
│   │   ├── 20261212160000-add-password-reset-otp-purpose.cjs
│   │   ├── 20261213091500-create-events-table.cjs
│   │   └── 20261213121000-create-bookings-table.cjs
│   ├── src/
│   │   ├── auth/                         # AuthController, AuthService, JwtStrategy, Guards, Roles, DTOs, Schemas
│   │   ├── bookings/                     # BookingsController, BookingsService, DTOs, Schemas
│   │   ├── common/                       # CurrentUser decorator, ZodValidationPipe, interfaces, Argon2id util, shared Zod fields
│   │   ├── database/
│   │   │   ├── models/                   # User, Otp, UserSession, Event, Booking Sequelize models
│   │   │   └── seeds/                    # Idempotent Admin seed (admin.seed.ts, run-admin-seed.ts)
│   │   ├── email/                        # EmailModule & EmailService (Nodemailer)
│   │   ├── events/                       # EventsController, EventsService, DTOs, Schemas
│   │   ├── users/                        # UsersController, UsersService, DTOs, Schemas
│   │   ├── app.module.ts                 # Root module (Config, Throttler, Sequelize, feature modules)
│   │   └── main.ts                       # Bootstrap, cookie-parser, CORS
│   ├── .env.example                      # Safe environment variable template
│   ├── .prettierrc
│   ├── .sequelizerc
│   ├── oxlint.json
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.build.json
│   ├── vitest.config.ts
│   └── vitest.config.e2e.ts
├── frontend/
│   ├── src/
│   │   ├── assets/                       # Static assets
│   │   ├── components/                   # Reusable UI & route guards (RouteGuards, ConfirmationModal, Pagination, FeedbackStates, etc.)
│   │   ├── context/                      # AuthContext & ToastContext
│   │   ├── features/
│   │   │   ├── admin/                    # CreateEditEventModal, AddSeatsModal, EventManagementList, admin.schemas.ts
│   │   │   ├── auth/                     # Auth Zod schemas & OTP inputs
│   │   │   ├── bookings/                 # BookTicketsModal, BookingCard, bookings.schemas.ts
│   │   │   └── events/                   # EventCard, EventFilters, EventSearchBar, events.schemas.ts
│   │   ├── hooks/                        # useAuth, useToast, useDebounce
│   │   ├── layouts/                      # AppLayout (with logout confirmation) & AuthLayout
│   │   ├── pages/
│   │   │   ├── admin/                    # AdminEventsPage (/admin/events)
│   │   │   ├── public/                   # Login, Register, VerifyOtp, ForgotPassword, ResetPassword
│   │   │   └── user/                     # EventsDashboardPage (/), MyBookingsPage (/my-bookings), ProfilePage (/profile)
│   │   ├── services/                     # api-client.ts (withCredentials + 401 refresh), auth/users/events/bookings services
│   │   ├── types/                        # Shared TypeScript interfaces & enums
│   │   ├── utils/                        # 12h AM/PM date-time formatters, INR formatter, category metadata
│   │   └── App.tsx                       # Router & role-protected route tree
│   ├── tests/
│   │   └── user-flows.test.ts            # Node test runner unit tests (formatters, eligibility, Zod schemas)
│   ├── .env.example                      # Safe frontend environment variable template
│   ├── package.json
│   ├── tsconfig.app.json
│   └── vite.config.ts
└── README.md
```

---

## 3. Installed Packages & Where They Are Used

### Backend (`backend/package.json`)
* **Core Framework & Config:** `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `@nestjs/config`, `reflect-metadata`, `rxjs` — NestJS REST API, Express adapter, and `.env` configuration.
* **Database & Migrations:** `pg`, `pg-hstore`, `sequelize`, `sequelize-typescript`, `@nestjs/sequelize`, `sequelize-cli` — PostgreSQL ORM models, transactions, `LOCK.UPDATE` row locks, and migrations.
* **Authentication, Security & Validation:**
  * `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt` — JWT signing and `JwtStrategy` verification.
  * `argon2` — Argon2id hashing for passwords, OTPs, and admin seed (`src/common/security/password-hash.util.ts`).
  * `cookie-parser`, `@types/cookie-parser` — Reads `HttpOnly` `access_token` and `refresh_token` cookies.
  * `@nestjs/throttler` — Global and endpoint-specific IP rate limiting.
  * `zod` — Strict request/query validation (`z.strictObject`) via `ZodValidationPipe`.
* **Email:** `nodemailer`, `@types/nodemailer` — SMTP delivery for `REGISTER` and `PASSWORD_RESET` OTPs (`src/email/email.service.ts`).
* **Build, Testing & Quality:** `typescript`, `tsc-alias`, `source-map-support`, `vitest`, `@vitest/coverage-v8`, `@nestjs/testing`, `supertest`, `oxlint`, `prettier`.

### Frontend (`frontend/package.json`)
* **UI & Routing:** `react`, `react-dom`, `react-router-dom` — SPA routing and state management.
* **Styling & Icons:** `tailwindcss`, `@tailwindcss/vite`, `lucide-react` — Responsive UI styling and icons.
* **HTTP & Validation:** `axios` — Centralized `apiClient` with `withCredentials: true` and automatic 401 token refresh; `zod` — Client-side validation matching backend schemas.
* **Build & Quality:** `vite`, `typescript`, `oxlint`.

---

## 4. Database Schema & Migrations

All 6 migrations in `backend/migrations/` have been created and applied (`db:migrate`):

1. **`users`** — UUID PK, `name`, unique normalized `email`, `password_hash`, `role` (`USER` | `ADMIN`), `is_email_verified`, `paranoid` soft delete (`deleted_at`).
2. **`otps`** — UUID PK, `user_id` FK, `code_hash` (Argon2id), `purpose` (`REGISTER` | `PASSWORD_RESET`), `expires_at` (59 seconds from issuance), `consumed_at`, `created_at`.
3. **`user_sessions`** — UUID PK, `user_id` FK, `refresh_token_hash` (SHA-256), `expires_at`, `revoked_at`, plus partial unique index `user_sessions_active_user_unique_idx` (`WHERE revoked_at IS NULL`) enforcing **one active session per user**.
4. **`events`** — UUID PK, globally unique auto-generated `event_code` (`EVT-YYYYMMDD-001`), `name`, `venue`, `category` (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, `WORKSHOP`, `FESTIVAL`, `OTHER`), `start_date_time`, `end_date_time`, `ticket_price` (`DECIMAL(10,2)`), `seats_available`, `paranoid` soft delete (`deleted_at`), B-tree indexes (`start_date_time`, `category`, `ticket_price`), and `CHECK` constraints.
5. **`bookings`** — UUID PK, `user_id` FK, `event_id` FK, `tickets` (`>= 1`), `total_price` (`DECIMAL(10,2)` snapshot at booking time), `status` (`CONFIRMED` | `CANCELLED`), `booked_at`, `cancelled_at`.

---

## 5. Security, Rate Limiting & Core Business Logic

### Rate Limiting (`@nestjs/throttler`)
* **Global Default (`src/app.module.ts`):** `60` requests per `60` seconds per IP across all endpoints (skipped when `NODE_ENV === 'test'`).
* **Route-Specific Overrides:**
  * `POST /api/auth/register` — `5` requests / `60s`
  * `POST /api/auth/verify-otp` — `5` requests / `60s`
  * `POST /api/auth/resend-otp` — `3` requests / `60s` (plus 59-second OTP cooldown)
  * `POST /api/auth/login` — `5` requests / `60s`
  * `POST /api/auth/forgot-password` — `3` requests / `60s`
  * `POST /api/auth/reset-password` — `5` requests / `60s`
  * `POST /api/events/:id/book` — `10` requests / `60s`
* Exceeding any limit returns HTTP `429 Too Many Requests`.

### Core Business Logic Highlights
* **Authentication & Cookies:** Access tokens (JWT, default `15m`) are stored in an `HttpOnly` cookie (`access_token`, path `/`). Opaque refresh tokens (crypto-random, SHA-256 hashed in `user_sessions`, default `7d`) are stored in an `HttpOnly` cookie (`refresh_token`, path `/api/auth`).
* **Anti-Enumeration:** `register`, `resend-otp`, `verify-otp`, `login`, `forgot-password`, and `reset-password` return generic messages and consistent status codes so attackers cannot probe account existence or verification status.
* **Event Code Generation:** Uses a PostgreSQL transaction-level advisory lock keyed by the event's UTC start date (`pg_advisory_xact_lock`) with `paranoid: false` so concurrent `ADMIN` requests generate sequential, globally unique `EVT-YYYYMMDD-001` codes without collisions or reuse.
* **Concurrency-Safe Booking & Cancellation:** `bookTickets` and `cancelBooking` run inside Sequelize transactions with `SELECT ... FOR UPDATE` (`LOCK.UPDATE`) on the event/booking rows to prevent overselling or double cancellation.
* **Event Soft Deletion:** `DELETE /api/events/:id` soft-deletes the event and atomically marks its `CONFIRMED` bookings as `CANCELLED`.

---

## 6. Backend API Reference (Endpoints & Error Handling)

All request bodies and query parameters are validated with `ZodValidationPipe` (`z.strictObject`), returning **`400 Bad Request`** with `{ message: "Validation failed", errors: [{ field, message }] }` on invalid input or unknown fields.

### Auth (`/api/auth`)
| Method | Endpoint | Access | Behavior & Success Response | Error Conditions |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public (5/min) | Creates unverified `USER`, hashes password (Argon2id), sends 59s `REGISTER` OTP, returns `200` generic message. | `400` validation error; `429` rate limit; `503` email delivery failure. |
| `POST` | `/api/auth/verify-otp` | Public (5/min) | Verifies 6-digit `REGISTER` OTP, consumes OTP, marks email verified (`200`). | `400` invalid/expired/consumed OTP or unknown email (generic error); `429` rate limit. |
| `POST` | `/api/auth/resend-otp` | Public (3/min) | Invalidates previous active OTP and sends fresh 59s `REGISTER` OTP if unverified & cooldown elapsed (`200`). | `400` validation error; `429` rate limit; `503` email delivery failure. |
| `POST` | `/api/auth/login` | Public (5/min) | Verifies password & verified status, revokes prior session, creates 1 active session, sets `HttpOnly` cookies (`200`). | `400` validation error; `401` invalid credentials or unverified email (generic); `429` rate limit. |
| `POST` | `/api/auth/refresh` | Public (Cookie) | Validates `refresh_token` cookie, rotates SHA-256 hash (`LOCK.UPDATE`), issues new cookies (`200`). | `401` missing, invalid, expired, or revoked refresh session. |
| `POST` | `/api/auth/logout` | Public (Cookie) | Idempotently revokes active session matching `refresh_token` cookie and clears cookies (`200`). | `429` rate limit. |
| `POST` | `/api/auth/forgot-password` | Public (3/min) | Sends 59s `PASSWORD_RESET` OTP for verified accounts; returns `200` generic message. | `400` validation error; `429` rate limit; `503` email delivery failure. |
| `POST` | `/api/auth/reset-password` | Public (5/min) | Verifies `PASSWORD_RESET` OTP, updates password hash, consumes OTP, revokes active sessions (`200`). | `400` invalid/expired OTP or validation error; `429` rate limit. |

### Users (`/api/users`)
| Method | Endpoint | Access | Behavior & Success Response | Error Conditions |
|---|---|---|---|---|
| `GET` | `/api/users/me` | `USER`, `ADMIN` | Returns `{ id, name, email, role, isEmailVerified, createdAt }` (`200`). | `401` unauthenticated; `404` user not found. |
| `PATCH` | `/api/users/me` | `USER`, `ADMIN` | Updates authenticated user's `name` only (`200`). | `400` invalid name/unexpected fields; `401` unauthenticated; `404` user not found. |
| `PATCH` | `/api/users/me/password` | `USER`, `ADMIN` | Verifies `currentPassword`, updates password hash, revokes sessions, clears cookies (`200`). | `400` same password or invalid password; `401` wrong current password or unauthenticated. |

### Events (`/api/events`)
| Method | Endpoint | Access | Behavior & Success Response | Error Conditions |
|---|---|---|---|---|
| `POST` | `/api/events` | `ADMIN` only | Creates event with auto-generated `EVT-YYYYMMDD-001` code (`201`). | `400` invalid dates/fields; `401` unauthenticated; `403` non-admin; `409` code conflict. |
| `GET` | `/api/events` | `USER`, `ADMIN` | Returns paginated upcoming non-deleted events (`start_date_time > NOW()`) sorted by `start_date_time ASC` (`200`). | `400` invalid `page`/`limit`; `401` unauthenticated. |
| `GET` | `/api/events/search` | `USER`, `ADMIN` | Searches/filters upcoming events by `search` (`name`, `venue`, `event_code` ORed), `event_code`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `page`, `limit` (`200`). | `400` invalid query/date/price range; `401` unauthenticated. |
| `PUT` | `/api/events/:id` | `ADMIN` only | Updates `name`, `venue`, `category`, `start_date_time`, `end_date_time`, `ticket_price` (`200`). | `400` invalid UUID, empty payload, or past/invalid dates; `401` unauthenticated; `403` non-admin; `404` event not found. |
| `DELETE` | `/api/events/:id` | `ADMIN` only | Soft-deletes event and cancels its `CONFIRMED` bookings (`200`). | `400` invalid UUID; `401` unauthenticated; `403` non-admin; `404` event not found. |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` only | Atomically increments `seats_available` by `{ seats }` (`200`). | `400` invalid UUID, non-positive integer, or integer overflow; `401` unauthenticated; `403` non-admin; `404` event not found. |

### Bookings (`/api/events/:id/book`, `/api/bookings`)
| Method | Endpoint | Access | Behavior & Success Response | Error Conditions |
|---|---|---|---|---|
| `POST` | `/api/events/:id/book` | `USER`, `ADMIN` (10/min) | Books `{ tickets }` with `LOCK.UPDATE` on event, creates `CONFIRMED` booking with `total_price` snapshot (`201`). | `400` invalid UUID/tickets, event already started, or insufficient seats; `401` unauthenticated; `404` event not found; `429` rate limit. |
| `GET` | `/api/bookings/me` | `USER`, `ADMIN` | Returns paginated bookings (`page`, `limit` 1–50, default 12) for logged-in user, including deleted event metadata (`200`). | `400` invalid `page`/`limit`; `401` unauthenticated. |
| `POST` | `/api/bookings/:id/cancel` | `USER`, `ADMIN` | Owner-only cancellation before event start; sets `CANCELLED` and restores seats (`200`). | `400` already cancelled or event started; `401` unauthenticated; `403` another user's booking; `404` booking not found. |

---

## 7. Frontend Architecture & User/Admin Flows

* **Route Guards (`src/components/RouteGuards.tsx`):**
  * `PublicOnlyRoute`: `/login`, `/register`, `/verify-otp`, `/forgot-password`, `/reset-password`.
  * `ProtectedRoute`: `/` (Events Dashboard), `/my-bookings`, `/profile`.
  * `AdminRoute`: `/admin/events` (restricted to `ADMIN`; normal `USER` accounts cannot access or see the Admin Panel nav link).
* **API Client (`src/services/api-client.ts`):** Uses `VITE_API_BASE_URL` with `withCredentials: true` and an automatic single-flight 401 refresh interceptor (`/auth/refresh`) so tokens are never stored in `localStorage` or `sessionStorage`.
* **Events Dashboard (`/`):** Left sticky sidebar filters (Category dropdown, Price Range checkboxes: `₹0–₹100`, `₹100–₹500`, `₹500–₹1,000`, `₹1,000+`, From/To Date), top unified `EventSearchBar` with rotating placeholders (name, venue, event code), debounced server-side search, pagination, and `BookTicketsModal` with a confirmation popup.
* **My Bookings (`/my-bookings`):** Server-side paginated booking cards (`6` per page), `CONFIRMED`/`CANCELLED` status badges, deleted-event indicator, and owner cancellation with `ConfirmationModal`.
* **Profile (`/profile`):** View account details, update `name`, and change password (`currentPassword`, `newPassword` — clears session and redirects to `/login`).
* **Admin Panel (`/admin/events`):** Summary stats, debounced search + category filter, server-side pagination, responsive desktop table & mobile cards, shared `CreateEditEventModal` (with Edit confirmation), `AddSeatsModal` (with Add Seats confirmation), and soft-delete `ConfirmationModal`.
* **Formatting & Confirmation UX:** All timestamps render in local 12-hour `AM/PM` format, prices render in INR (`₹`), and Logout also prompts a `ConfirmationModal`.

---

## 8. Local Setup & Running Instructions

### Backend Setup (`backend/`)

1. **Install dependencies:**
   ```bash
   cd backend
   npm install
   ```

2. **Configure environment variables:**
   Copy `backend/.env.example` to `backend/.env` and fill in your PostgreSQL, SMTP, JWT, and Admin seed values (`DB_*`, `SMTP_*`, `JWT_ACCESS_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `SESSION_REFRESH_TTL`, `NODE_ENV`, `FRONTEND_URL`, `ADMIN_SEED_*`).

3. **Run database migrations & seed Admin:**
   ```bash
   npx sequelize-cli db:migrate
   npm run seed:admin
   ```

4. **Run the backend server:**
   ```bash
   # Development watch mode
   npm run start:dev

   # Or production build & start
   npm run build
   npm run start:prod
   ```

5. **Run tests, linting, and formatting:**
   ```bash
   npm test          # Unit tests (Vitest)
   npm run test:cov  # Coverage report
   npm run lint      # Oxlint
   npm run format    # Prettier
   ```

### Frontend Setup (`frontend/`)

1. **Install dependencies:**
   ```bash
   cd frontend
   npm install
   ```

2. **Configure environment variables:**
   Copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL` (for example `http://localhost:3000/api`).

3. **Run the development server & checks:**
   ```bash
   npm run dev       # Starts Vite dev server (http://localhost:5173)
   npm run build     # TypeScript check (tsc -b) + Vite production build
   npm run lint      # Oxlint
   node --test tests/user-flows.test.ts
   ```

---

## 9. Current Verification & Test Status

* **Backend Unit Tests (`npm test`):** `6` test files passed, `60` tests passed (`app.controller.spec.ts`, `auth.service.spec.ts`, `users.service.spec.ts`, `admin.seed.spec.ts`, `events.service.spec.ts`, `bookings.service.spec.ts`).
* **Backend Build & Lint:** Passing (`0` errors).
* **Database Migrations:** All `6` Sequelize migrations created and applied on local PostgreSQL.
* **Frontend Unit Tests (`node --test tests/user-flows.test.ts`):** `4` suites passed, `12` tests passed (utility helpers, cancellation eligibility, user & booking Zod schemas, admin event validation & date/time conversion).
* **Frontend Build & Lint:** `npm run build` (`tsc -b && vite build`) passing (`0` errors); `npm run lint` (`oxlint`) passing (`0` errors, `8` warnings).

---

## 10. Screenshots

### Authentication
**Registration Page**
![Registration Page](screenshots/Registration_Page.jpg)

**OTP Verification Page (59s Countdown)**
![OTP Verification Page](screenshots/OTP_Verification_Page.jpg)

**Login Page**
![Login Page](screenshots/Login_Page.jpg)

---

### User Events Dashboard & Bookings
**Events Dashboard (Search, Sidebar Filters & Event Cards)**
![Events Dashboard 1](screenshots/Events_Page_1.jpg)
![Events Dashboard 2](screenshots/Events_Page_2.jpg)
![Events Dashboard 3](screenshots/Events_Page_3.jpg)

**My Bookings (Paginated History & Cancellation)**
![My Bookings 1](screenshots/MyBookings_Page_1.jpg)
![My Bookings 2](screenshots/MyBookings_Page_2.jpg)

---

### Profile & Logout
**User Profile & Change Password**
![Profile](screenshots/Profile.jpg)
![Profile Page](screenshots/Profile_Page.jpg)

**Logout Confirmation**
![Logout Confirmation](screenshots/Log_Out_Confirmation.jpg)

---

### Admin Events Management Panel
**Admin Events Dashboard**
![Admin Panel CRUD Events](screenshots/Admin_Panel_CRUD_Events.jpg)
![Admin Panel CRUD 2](screenshots/Admin_Panel_CRUD_2.jpg)

**Create Event**
![Create Events](screenshots/Create_Events.jpg)

**Edit Event**
![Edit Events](screenshots/Edit_Events.jpg)

**Add Available Seats**
![Add Available Seats](screenshots/Add_Available_Seats.jpg)

**Delete Event Confirmation**
![Delete Events](screenshots/Delete_Events.jpg)

---

## 11. My AI Usage

* **AI Tools Used:**
  * **Gemini (Antigravity):** Used for architecture design, Sequelize models and migrations, Zod validation schemas, service/controller implementation, security hardening (Argon2id, `HttpOnly` cookies, anti-enumeration, advisory locks, row-level locking, rate limiting), React + Tailwind frontend implementation, and unit test suites.
  * **ChatGPT:** Used for brainstorming edge cases, reviewing requirements, and clarifying design trade-offs.
* **How AI Impacted My Workflow:**
  * AI accelerated boilerplate generation, strict TypeScript typing (zero `any`), and concurrency-safe database patterns while letting me focus on reviewing business rules, running migrations, and verifying endpoints locally (`npm run start:dev`, Postman, and browser testing). Every generated module was inspected, built, linted, and tested before moving to the next step.
