# Event Ticket Booking System

A full-stack Event Ticket Booking System built with **NestJS**, **TypeScript (ESM)**, **PostgreSQL**, **Sequelize**, **Zod**, and **Vitest** (backend complete), with a **React + Tailwind CSS** frontend planned in `frontend/`.

---

## 1. Project Overview

The system allows users to register and verify their email via a 6-digit OTP, log in securely using `HttpOnly` cookie-based JWT + opaque refresh-token sessions, browse and search upcoming events, book tickets with concurrency-safe seat locking, and cancel bookings before an event starts. Administrators can manage events (`POST`, `PUT`, `DELETE`, `add-seats`) using role-based access control (`ADMIN`).

---

## 2. Project Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── config/
│   │   └── config.cjs                    # Sequelize CLI config loading backend/.env
│   ├── migrations/                       # Executed PostgreSQL migrations (5 files)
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
├── frontend/                             # Pending: React + Tailwind CSS SPA
└── README.md
```

---

## 3. Installed Packages & Where They Are Used

### Core Framework & Configuration
* `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express` — NestJS REST API, controllers, guards, pipes, and Express HTTP adapter.
* `@nestjs/config` — Global `.env` loading (`ConfigModule.forRoot`) and typed config injection (`ConfigService`).
* `reflect-metadata`, `rxjs` — NestJS decorator metadata and reactive internals.

### Database & Migrations
* `pg`, `pg-hstore` — PostgreSQL driver for Node.js.
* `sequelize`, `sequelize-typescript`, `@nestjs/sequelize` — ORM models (`User`, `Otp`, `UserSession`, `Event`, `Booking`), transactions, row locking (`LOCK.UPDATE`), and NestJS DI (`@InjectModel`).
* `sequelize-cli` — Database migrations (`backend/migrations/`).

### Authentication, Security & Validation
* `@nestjs/jwt`, `@nestjs/passport`, `passport`, `passport-jwt` — JWT access token signing and Passport `JwtStrategy` (`src/auth/`).
* `argon2` — Argon2id hashing for user passwords, OTP codes, and admin seed (`src/common/security/password-hash.util.ts`).
* `cookie-parser`, `@types/cookie-parser` — Parses `HttpOnly` `access_token` and `refresh_token` cookies (`src/main.ts`, `JwtStrategy`, `AuthController`).
* `@nestjs/throttler` — Global and per-route IP rate limiting (`src/app.module.ts`, `AuthController`, `BookingsController`).
* `zod` — Strict request/query validation (`z.strictObject`) and inferred DTO types (`src/common/pipes/zod-validation.pipe.ts`, `src/**/schemas/`).

### Email
* `nodemailer`, `@types/nodemailer` — SMTP email delivery for registration and password-reset OTPs (`src/email/email.service.ts`).

### Build, Testing & Code Quality
* `typescript`, `tsc-alias`, `source-map-support` — TypeScript compilation (`nodenext` ESM) and `@/` path-alias rewriting in `dist/`.
* `vitest`, `@vitest/coverage-v8`, `@nestjs/testing`, `supertest` — Unit and E2E testing framework.
* `oxlint`, `prettier` — Linting (`npm run lint`) and formatting (`npm run format`).

---

## 4. Database Schema & Migrations

All migrations in `backend/migrations/` have been created and applied (`db:migrate`):
1. **`users`** — UUID PK, `name`, unique normalized `email`, `password_hash`, `role` (`USER` | `ADMIN`), `is_email_verified`, `paranoid` soft delete (`deleted_at`).
2. **`otps`** — UUID PK, `user_id` FK, `code_hash` (Argon2id), `purpose` (`REGISTER` | `PASSWORD_RESET`), `expires_at` (59s), `consumed_at`, `created_at`.
3. **`user_sessions`** — UUID PK, `user_id` FK, `refresh_token_hash` (SHA-256), `expires_at`, `revoked_at`, plus partial unique index `user_sessions_active_user_unique_idx` (`WHERE revoked_at IS NULL`) enforcing one active session per user.
4. **`events`** — UUID PK, globally unique auto-generated `event_code` (`EVT-YYYYMMDD-001`), `name`, `venue`, `category` (`CONCERT`, `CONFERENCE`, `SPORTS`, `THEATRE`, `WORKSHOP`, `FESTIVAL`, `OTHER`), `start_date_time`, `end_date_time`, `ticket_price` (`DECIMAL(10,2)`), `seats_available`, `paranoid` soft delete (`deleted_at`), plus B-tree indexes and `CHECK` constraints.
5. **`bookings`** — UUID PK, `user_id` FK, `event_id` FK, `tickets` (`>= 1`), `total_price` (`DECIMAL(10,2)` snapshot at booking time), `status` (`CONFIRMED` | `CANCELLED`), `booked_at`, `cancelled_at`.

---

## 5. Implemented Backend APIs

### Auth (`/api/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public (Throttled) | Registers unverified `USER`, hashes password with Argon2id, sends 59s `REGISTER` OTP; anti-enumeration generic response. |
| `POST` | `/api/auth/verify-otp` | Public (Throttled) | Verifies 6-digit `REGISTER` OTP atomically, marks OTP consumed and user verified. |
| `POST` | `/api/auth/resend-otp` | Public (Throttled) | Enforces 59s cooldown, invalidates prior active OTP, sends fresh `REGISTER` OTP; generic response. |
| `POST` | `/api/auth/login` | Public (Throttled) | Verifies credentials & verified status, revokes previous active session, creates 1 active `UserSession`, sets `HttpOnly` `access_token` & `refresh_token` cookies. |
| `POST` | `/api/auth/refresh` | Public (Cookie) | Reads `refresh_token` cookie, rotates SHA-256 token hash atomically (`LOCK.UPDATE`), issues new cookies. |
| `POST` | `/api/auth/logout` | Public (Cookie) | Idempotently revokes active session matching `refresh_token` cookie and clears both cookies. |
| `POST` | `/api/auth/forgot-password` | Public (Throttled) | Sends 59s `PASSWORD_RESET` OTP to verified users; generic anti-enumeration response. |
| `POST` | `/api/auth/reset-password` | Public (Throttled) | Verifies `PASSWORD_RESET` OTP, updates Argon2id password hash, consumes OTP, revokes all active sessions. |

### Users (`/api/users`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/users/me` | `USER`, `ADMIN` (`JwtAuthGuard`) | Returns safe profile (`id`, `name`, `email`, `role`, `isEmailVerified`, `createdAt`). |
| `PATCH` | `/api/users/me` | `USER`, `ADMIN` (`JwtAuthGuard`) | Updates only the authenticated user's `name`. |
| `PATCH` | `/api/users/me/password` | `USER`, `ADMIN` (`JwtAuthGuard`) | Verifies `currentPassword`, updates `password_hash`, revokes active session, clears cookies. |

### Events (`/api/events`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/events` | `ADMIN` only | Creates event with backend-generated `EVT-YYYYMMDD-001` code using PostgreSQL advisory lock. |
| `GET` | `/api/events` | `USER`, `ADMIN` | Lists paginated upcoming non-deleted events (`start_date_time > NOW()`) sorted by `start_date_time ASC`. |
| `GET` | `/api/events/search` | `USER`, `ADMIN` | Searches/filters upcoming events by `event_code`, `name`, `venue`, `category`, date range, and price range (`page`, `limit`). |
| `PUT` | `/api/events/:id` | `ADMIN` only | Updates event details (`name`, `venue`, `category`, dates, `ticket_price`); `event_code` and `seats_available` cannot be modified. |
| `DELETE` | `/api/events/:id` | `ADMIN` only | Soft-deletes event (`paranoid`) and atomically cancels its `CONFIRMED` bookings. |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` only | Atomically increments `seats_available` (`{ "seats": number }`). |

### Bookings (`/api/events/:id/book`, `/api/bookings`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/events/:id/book` | `USER`, `ADMIN` (Throttled) | Books `{ "tickets": number }` inside a transaction with `LOCK.UPDATE` on the event, prevents overselling, stores `total_price` snapshot. |
| `GET` | `/api/bookings/me` | `USER`, `ADMIN` | Returns paginated bookings for the logged-in user, including soft-deleted event history (`is_deleted: true`). |
| `POST` | `/api/bookings/:id/cancel` | `USER`, `ADMIN` | Owner-only cancellation before event start; marks `CANCELLED` and restores `tickets` to `seats_available`. |

---

## 6. Local Setup & Running Instructions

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
* **Pending:** React + Tailwind CSS SPA will be implemented in `frontend/`.

---

## 7. Current Verification & Test Status

* **Unit Tests (`npm test`):** `6` test files passed, `60` tests passed:
  * `src/app.controller.spec.ts` (`1` test)
  * `src/auth/auth.service.spec.ts` (`15` tests)
  * `src/users/users.service.spec.ts` (`7` tests)
  * `src/database/seeds/admin.seed.spec.ts` (`3` tests)
  * `src/events/events.service.spec.ts` (`17` tests)
  * `src/bookings/bookings.service.spec.ts` (`17` tests)
* **Build (`npm run build`):** Passing (`0` errors).
* **Lint (`npm run lint`):** Passing (`0` warnings, `0` errors across `77` files).
* **Database Migrations:** All `6` Sequelize migrations created and applied on local PostgreSQL (`event_booking_db`).

---

## 8. Screenshots

* **Pending:** Final UI screenshots will be added after the React + Tailwind frontend is built.

---

## 9. My AI Usage

* **AI Tools Used:**
  * **Gemini (Antigravity):** Used for architecture design, Sequelize models and migrations, Zod validation schemas, service/controller implementation, security hardening (Argon2id, `HttpOnly` cookies, anti-enumeration, advisory locks, row-level locking, rate limiting), and Vitest unit test suites.
  * **ChatGPT:** Used for brainstorming edge cases, reviewing requirements, and clarifying design trade-offs.
* **How AI Impacted My Workflow:**
  * AI significantly accelerated boilerplate generation, TypeScript strict typing (zero `any`), and concurrency-safe database patterns while letting me focus on reviewing business rules, running migrations, and verifying endpoints locally (`npm run start:dev` and Postman). Every generated module was inspected, built, linted, and tested before moving to the next step.
