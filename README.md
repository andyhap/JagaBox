# SmartSafe (JagaBox)

SmartSafe is an IoT safe project: an ESP32 main controller with RFID/button access, door, movement, and temperature/humidity sensing, local alarm outputs, and a separate ESP32-CAM for photo evidence. This repository holds the web dashboard, the backend API, and the project's design documentation.

> **Status:** in development. Dashboard, Monitoring, Alerts & Events, Camera & Evidence, Settings / Profile (Account), Login, and Forgot Password screens exist, with dark and light themes. Sign-in, the first-login password change, password recovery, Settings / Profile, and account management work against the real API, and every app page requires a session. Settings / Notifications and Device Connection remain under design revision. Device communication, notifications, and evidence storage are not implemented. Sensor values, events, and evidence shown in the UI are illustrative placeholders, not live data.

## Stack

| Part | Technology | Location |
|---|---|---|
| Frontend | React + TypeScript + Vite SPA | repository root (`src/`, `public/`, `index.html`) |
| Backend/API | Bun + Elysia | `api/` (Bun workspace) |
| Firmware | ESP32 / ESP32-CAM | planned, not created yet |

Database: PostgreSQL with Prisma (`users` and `sessions` tables). Web authentication: HttpOnly Cookie; React Native CLI mobile authentication: Bearer opaque token; both use server-side PostgreSQL sessions. The web, API, and PostgreSQL will be hosted on one VPS, which is not configured yet. Device transport is not decided yet. See [`docs/system-design/architecture.md`](./docs/system-design/architecture.md).

## Requirements

- [Bun](https://bun.com/) (used for installs, scripts, and the API runtime)
- PostgreSQL (the project uses version 18 locally)
- A [Resend](https://resend.com/) API key for a verified sending domain

## Getting started

Install dependencies for the root frontend and the `api/` workspace:

```sh
bun install
```

### Frontend

The web client needs the API running, because every app page requires a session. Start the API first (see below), then run from the repository root:

```sh
bun run dev      # start the Vite dev server; /api is proxied to the API
bun run build    # type-check and build to dist/
bun run lint     # run ESLint
bun run test     # run frontend unit tests (bun test, *.test.ts under src/)
bun run preview  # preview the production build
```

| Route | Screen |
|---|---|
| `/` | Dashboard |
| `/monitoring` | Monitoring |
| `/alerts-events` | Alerts & Events |
| `/camera-evidence` | Camera & Evidence |
| `/settings` | Settings / Profile (connected to the API) |
| `/login` | Login (connected to the API), with the required first-login password change |
| `/forgot-password` | Forgot Password (connected to the API; codes are sent through Resend) |

Client-side routes need a production fallback to `index.html`. This is not configured yet.

### API

The API needs PostgreSQL and `api/.env`; copy `api/.env.example` and replace its placeholders, including `RESEND_API_KEY`, which the API requires to start. Run from `api/`:

```sh
cd api
bun run db:generate        # generate the Prisma client after cloning or changing the schema
bun run db:migrate:deploy  # apply migrations
bun run db:migrate:dev     # create a new migration during development
bun run master:create --name "Full Name" --email you@example.com  # one-time: create the Master
bun run dev                # start the API with watch mode on http://localhost:3000
bun run start              # start the API without watch mode
bun run build              # bundle to api/dist/
bun run typecheck          # type-check the API
bun run test               # run API unit tests
```

The auth, recovery, profile, and account tests need a real database and are skipped without one. Point `TEST_DATABASE_URL` at a migrated database whose name ends in `_test`. **Its rows are deleted on every run**, so never use the dev or production database:

```powershell
# Once, as a PostgreSQL role that can create databases:
& "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -U smartsafe_dev -h localhost smartsafe_test

# From api/, with your own password in the URL:
$env:TEST_DATABASE_URL = "postgresql://smartsafe_dev:change-me@localhost:5432/smartsafe_test"
$env:DATABASE_URL = $env:TEST_DATABASE_URL; bun run db:migrate:deploy
bun run test
Remove-Item Env:DATABASE_URL, Env:TEST_DATABASE_URL
```

Implemented routes are listed in section 2.1 of [`docs/system-design/api-contracts.md`](./docs/system-design/api-contracts.md). Other routes there are proposals until implemented.

## Configuration and secrets

Never commit real credentials (Telegram bot tokens, Discord webhooks, device secrets, database credentials, the Resend API key). `.env` files are ignored by Git. `api/.env.example` lists every setting with clearly fake placeholder values. In production, leave out `NODE_ENV=development` so the session cookie stays `Secure`, and set `TRUSTED_PROXY_IP_HEADER` behind the reverse proxy.

## Documentation

- [`AGENTS.md`](./AGENTS.md) — shared rules for coding agents.
- [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md) — repository map, current versus planned.
- [`CHECKLIST.md`](./CHECKLIST.md) — progress for frontend and backend: done, fixes, items to verify, and decisions waiting for team approval.
- [`docs/frontend.md`](./docs/frontend.md) and [`docs/backend.md`](./docs/backend.md) — general engineering and security guidelines.
- [`docs/system-design/`](./docs/system-design/) — architecture, data flow, PostgreSQL conceptual schema, hybrid authentication, authorization, and API contracts.
- [`smartsafe-dashboard-handoff/`](./smartsafe-dashboard-handoff/) — design handoffs and reference screenshots for each screen (`reference/*.png` are the visual targets).
