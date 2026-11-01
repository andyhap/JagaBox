# SmartSafe (JagaBox)

SmartSafe is an IoT safe project: an ESP32 main controller with RFID/button access, door, movement, and temperature/humidity sensing, local alarm outputs, and a separate ESP32-CAM for photo evidence. This repository holds the web dashboard, the backend API, and the project's design documentation.

> **Status:** frontend design preview. Dashboard, Monitoring, Alerts & Events, Camera & Evidence, Login, and Forgot Password screens exist, with dark and light themes. Settings / Profile (Account) has an accepted reference and a design handoff, but is not implemented yet. Settings / Notifications and Device Connection remain under design revision. PostgreSQL with Prisma and hybrid Web/Mobile authentication are selected, but database migrations, authentication, account management, device communication, notifications, and evidence storage are not implemented. Sensor values, events, and evidence shown in the UI are illustrative placeholders, not live device data.

## Stack

| Part | Technology | Location |
|---|---|---|
| Frontend | React + TypeScript + Vite SPA | repository root (`src/`, `public/`, `index.html`) |
| Backend/API | Bun + Elysia | `api/` (Bun workspace) |
| Firmware | ESP32 / ESP32-CAM | planned, not created yet |

Database: PostgreSQL with Prisma (selected; not installed yet). Web authentication: HttpOnly Cookie; React Native CLI mobile authentication: Bearer opaque token; both use server-side PostgreSQL sessions. The web, API, and PostgreSQL will be hosted on one VPS, which is not configured yet. Device transport is not decided yet. See [`docs/system-design/architecture.md`](./docs/system-design/architecture.md).

## Requirements

- [Bun](https://bun.com/) (used for installs, scripts, and the API runtime)

## Getting started

Install dependencies for the root frontend and the `api/` workspace:

```sh
bun install
```

### Frontend

Run from the repository root:

```sh
bun run dev      # start the Vite dev server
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
| `/login` | Login (UI only; not linked from the app yet) |
| `/forgot-password` | Forgot Password (UI only) |
| Settings / Profile | Account Settings (handoff documented; UI not implemented) |

Client-side routes need a production fallback to `index.html`. This is not configured yet.

### API

Run from `api/`:

```sh
cd api
bun run dev      # start the API with watch mode on http://localhost:3000
bun run start    # start the API without watch mode
bun run build    # bundle to api/dist/
bun run test     # run bun test (no API test files exist yet, so this currently reports an error)
```

Only the local smoke-test routes `GET /` and `GET /health` exist today. Routes in [`docs/system-design/api-contracts.md`](./docs/system-design/api-contracts.md) are proposals until implemented.

## Configuration and secrets

Never commit real credentials (Telegram bot tokens, Discord webhooks, device secrets, database credentials). `.env` files are ignored by Git; if an example file is needed, add `.env.example` with clearly fake placeholder values.

## Documentation

- [`AGENTS.md`](./AGENTS.md) — shared rules for coding agents.
- [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md) — repository map, current versus planned.
- [`CHECKLIST.md`](./CHECKLIST.md) — progress for frontend and backend: done, fixes, items to verify, and decisions waiting for team approval.
- [`docs/frontend.md`](./docs/frontend.md) and [`docs/backend.md`](./docs/backend.md) — general engineering and security guidelines.
- [`docs/system-design/`](./docs/system-design/) — architecture, data flow, PostgreSQL conceptual schema, hybrid authentication, authorization, and proposed API contracts.
- [`smartsafe-dashboard-handoff/`](./smartsafe-dashboard-handoff/) — design handoffs and reference screenshots for each screen (`reference/*.png` are the visual targets).
