# Event Ticket Booking System

A full-stack Event Ticket Booking System built following strict **Test-Driven Development (TDD: Red-Green-Refactor)** and clean coding practices.

---

## Tech Stack

* **Backend:** NestJS v12, TypeScript (ESM), Node.js
* **Database & ORM:** PostgreSQL, Sequelize, `sequelize-typescript`, `@nestjs/sequelize`
* **Configuration:** `@nestjs/config` (`.env`)
* **Security & Validation:** `argon2` (Argon2id password hashing), `@nestjs/jwt`, `passport-jwt`, `zod`
* **Testing:** Vitest, `@nestjs/testing`, Supertest
* **Formatting & Linting:** Prettier (`npm run format`), Oxlint (`npm run lint`)
* **Frontend:** `frontend/` directory reserved for the React + Tailwind CSS SPA

---

## Project Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── src/
│   │   ├── auth/
│   │   │   ├── auth.service.ts        # User registration service logic
│   │   │   └── auth.service.spec.ts   # Unit tests for AuthService.register()
│   │   ├── app.controller.ts
│   │   ├── app.controller.spec.ts
│   │   ├── app.module.ts              # ConfigModule + Sequelize PostgreSQL setup
│   │   ├── app.service.ts
│   │   └── main.ts
│   ├── .env                           # Local environment variables (not committed)
│   ├── .prettierrc
│   ├── oxlint.json
│   ├── package.json
│   ├── tsconfig.json
│   ├── tsconfig.build.json
│   ├── vitest.config.ts
│   └── vitest.config.e2e.ts
├── frontend/
└── README.md
```

---

## What Has Been Done So Far

### 1. TypeScript ESM & `@/` Import Alias Setup
* Configured `"paths": { "@/*": ["./src/*"] }` in `backend/tsconfig.json` (inherited by `backend/tsconfig.build.json`).
* Added `tsc-alias` to `backend/package.json` (`"build": "nest build && tsc-alias -p tsconfig.build.json"`) so compiled ESM files in `dist/` resolve `@/` imports cleanly.
* Configured `resolve.tsconfigPaths: true` and `resolve.alias` (`@` -> `backend/src`) in `backend/vitest.config.ts` while preserving ESM and Vitest globals.

### 2. PostgreSQL & Sequelize Configuration (`backend/src/app.module.ts`)
* Configured `ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' })` to load environment variables globally.
* Configured `SequelizeModule.forRootAsync()` with `ConfigService` using:
  * `DB_HOST`
  * `DB_PORT`
  * `DB_USERNAME`
  * `DB_PASSWORD`
  * `DB_NAME`
  * `DB_DIALECT` (`postgres`)
* Enabled `autoLoadModels: true` for future Sequelize models.
* Set `synchronize: false` so schema changes are managed explicitly via Sequelize migrations.
* Disabled raw SQL logging (`logging: false`) and added `OnModuleInit` connection verification (`sequelize.authenticate()`) with safe error logging (no credentials exposed).

### 3. User Registration Service (`backend/src/auth/auth.service.ts`)
* Implemented `AuthService.register()` following TDD:
  * Trims and normalizes email addresses to lowercase.
  * Checks for existing users by email and rejects duplicates with NestJS `ConflictException`.
  * Hashes passwords using **Argon2id** (`argon2.argon2id`).
  * Sets `is_email_verified: false` and default role `'USER'`.
  * Does not create user sessions or generate JWT tokens during registration.
  * Strips `password` from the returned user object so plain-text or hashed passwords are never returned.

### 4. Unit Testing (`backend/src/auth/auth.service.spec.ts`)
* Followed the **Red-Green-Refactor** cycle using Vitest with mocked dependencies (`USER_MODEL`, `SESSION_MODEL`, `JWT_SERVICE`, and `argon2`).
* **Implemented Registration Unit Tests (7 tests):**
  1. Creates a new user with `is_email_verified: false` when valid registration details are provided.
  2. Stores the password as an Argon2id hash and never stores or returns plain-text passwords.
  3. Rejects duplicate email addresses with `ConflictException` without calling `create`.
  4. Normalizes mixed-case email addresses to lowercase for both lookup and creation.
  5. Assigns the default `USER` role to new users.
  6. Does not create a user session during registration.
  7. Does not generate authentication tokens (`sign` / `signAsync` not called, no token fields returned) during registration.

---

## Environment Configuration

Create `backend/.env` with your local PostgreSQL settings:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=your_postgres_username
DB_PASSWORD=your_postgres_password
DB_NAME=event_booking_db
DB_DIALECT=postgres
```

---

## Setup & Useful Commands

Run all commands from the `backend/` directory:

```bash
# Install dependencies
npm install

# Compile TypeScript and rewrite @/ path aliases in dist/
npm run build

# Run all unit tests
npm test

# Run only AuthService unit tests
npx vitest run src/auth/auth.service.spec.ts

# Format code with Prettier
npm run format

# Lint code with Oxlint
npm run lint

# Start NestJS in watch mode
npm run start:dev
```

---

## Current Verification Status

* **Build (`npm run build`):** Passing (`nest build && tsc-alias -p tsconfig.build.json`).
* **Unit Tests (`npm test`):** `2` test files passed, `8` tests passed (`app.controller.spec.ts`: 1 test, `auth.service.spec.ts`: 7 tests).
* **Database Connection:** Verified against local PostgreSQL (`event_booking_db`) via `AppModule` initialization.
