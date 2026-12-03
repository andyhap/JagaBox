<p align="center">
  <img src="apps/web/public/logo-with-bg.svg" width="160" alt="JagaBox logo">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-887BA6?style=flat" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/status-in%20development-887BA6?style=flat" alt="Status: in development">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Bun-000000?style=flat&logo=bun&logoColor=white" alt="Bun">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/React-20232A?style=flat&logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white" alt="Vite">
  <img src="docs/assets/badges/elysia.svg" alt="Elysia">
  <img src="https://img.shields.io/badge/Prisma-2D3748?style=flat&logo=prisma&logoColor=white" alt="Prisma">
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white" alt="PostgreSQL">
  <img src="https://img.shields.io/badge/Expo-000020?style=flat&logo=expo&logoColor=white" alt="Expo">
</p>

# SmartSafe (JagaBox)

SmartSafe is an IoT safe project: an ESP32 main controller with RFID card plus PIN-on-buttons access, door, movement, and temperature/humidity sensing, local alarm outputs, and a separate ESP32-CAM for photo evidence. This repository holds the web dashboard, the backend API, and the project's design documentation.

> **Status:** in development. Dashboard, Monitoring, Alerts & Events, Camera & Evidence, Settings / Profile (Account), Settings / Notifications, Login, and Forgot Password screens exist, with dark and light themes. Sign-in, the first-login password change, password recovery, Settings / Profile, account management, and Settings / Notifications (Telegram setup, test messages, routing, and delivery history) work against the real API, and every app page requires a session. Settings / Device Connection (ticket JB-011) lets the Master register the SmartSafe, create, rotate, and revoke each board's Device Key, and set the safe PIN, and shows a Member the status sections; the sidebar status card and header chip show the ESP32 Controller's real Device Status for both roles, from one shared 15 s poll that the Device Connection page also uses (ticket JB-012). The web app can be switched between English and Indonesian from the header (ticket JB-016); the first visit follows the browser language. Heartbeat and telemetry routes, with a Telegram message when a board goes offline or comes back, are implemented (ticket JB-003); their migration is applied to the dev, test, and staging databases. The device events route (ticket JB-004) stores events from the ESP32 Controller and sends the mapped alarm and door events, plus the server's temperature and humidity notifications, to Telegram according to the routing switches; its migration is also applied to the dev, test, and staging databases. The evidence route (ticket JB-005) accepts alarm photos from the ESP32-CAM one per request, stores them privately in `EVIDENCE_DIR` for 90 days, links them to their alarm, sends them to Telegram, and raises `camera.upload_failed` when an alarm gets no photo within 60 s; its migration is applied to the local dev and test databases and to staging (1 Dec 2026). The Safe PIN API (ticket JB-006) lets the Master save the 6-digit safe PIN with the password, stores only a salted hash of it, and delivers it to the ESP32 Controller through the heartbeat's config version and `GET /api/v1/device/config`; its migration is applied to the local dev and test databases, not yet to staging. The web Dashboard, Monitoring, Alerts & Events, and Camera & Evidence show real data from the dashboard read API, including the photos and a Master-only photo delete (tickets JB-018 to JB-021, 3 Dec 2026); the mobile tabs do the same (ticket JB-022). No firmware sends to the API yet.

## Stack

| Part | Technology | Location |
|---|---|---|
| Frontend | React + TypeScript + Vite SPA | `apps/web/` (Bun workspace) |
| Backend/API | Bun + Elysia | `apps/api/` (Bun workspace) |
| Mobile | Expo (React Native) with Expo Router | `apps/mobile/` (Bun workspace) |
| Landing page | Static React + TypeScript + Vite site on Vercel | `apps/landing/` (Bun workspace) |
| Firmware | ESP32 / ESP32-CAM | Arduino; both sketches are in [`firmware/`](./firmware/README.md). The ESP32-CAM sketch already talks to the API (heartbeat and photo upload); the ESP32 Controller has no server connection yet (JB-008) |

Database: PostgreSQL with Prisma (`users`, `sessions`, `password_recovery_challenges`, `account_audit_logs`, `notification_destinations`, `notification_routes`, `notification_deliveries`, `smart_safes`, `device_components`, and `device_keys` tables, `telemetry_readings`, `device_events`, `evidence_photos`, and `safe_pins`; the photo files themselves live in `EVIDENCE_DIR`). Web authentication: HttpOnly Cookie; Expo (React Native) mobile authentication: Bearer opaque token; both use server-side PostgreSQL sessions. The web, API, and PostgreSQL will be hosted on one VPS, which is not configured yet. Devices send to the API over HTTPS with a per-board token, which the API already checks; the heartbeat, telemetry, event, evidence, and config routes exist ([`device-communication.md`](./docs/system-design/device-communication.md)). See [`docs/system-design/architecture.md`](./docs/system-design/architecture.md).

## Requirements

- [Bun](https://bun.com/) 1.4.3 (used for installs, scripts, and the API runtime). The pinned version is set in `shell.nix` and in `bun-version` of `.github/workflows/ci.yml`. Install that version yourself, or use [Nix](https://nixos.org/) with [direnv](https://direnv.net/): `direnv allow` loads `shell.nix`, which pins Bun and supplies the Prisma engines from nixpkgs for systems where Prisma has no prebuilt engines. Without direnv, prefix commands with `direnv exec .` or run them through `nix-shell --run '...'`. Nix is optional.
- PostgreSQL (the project uses version 18 locally)
- A [Resend](https://resend.com/) API key for a verified sending domain

## Getting started

Install dependencies for every workspace from the repository root. They share one `bun.lock` there:

```sh
bun install --frozen-lockfile
```

Do not run a plain `bun install` or change `bun.lock` unless you are changing dependencies on purpose.

### Frontend

The web client needs the API running, because every app page requires a session. Start the API first (see below), then run from the repository root:

```sh
bun run dev      # start the Vite dev server; /api is proxied to the API
bun run build    # type-check and build to apps/web/dist/
bun run lint     # run ESLint
bun run test     # run frontend unit tests (bun test, *.test.ts under apps/web/src/)
bun run preview  # preview the production build
```

To develop the web against a shared API instead of a local one, copy `apps/web/.env.example` to `apps/web/.env.local` and set `API_PROXY_TARGET`. Use Chrome or Firefox for this, because Safari can refuse the `Secure` session cookie on local HTTP.

| Route | Screen |
|---|---|
| `/` | Dashboard |
| `/monitoring` | Monitoring |
| `/alerts-events` | Alerts & Events |
| `/camera-evidence` | Camera & Evidence |
| `/settings` | Settings / Profile (connected to the API) |
| `/settings/notifications` | Settings / Notifications (connected to the API; a Member sees the delivery history only) |
| `/login` | Login (connected to the API), with the required first-login password change |
| `/forgot-password` | Forgot Password (connected to the API; codes are sent through Resend) |
| any other path | Page not found, inside the app shell (signed-out visitors go to Login first) |

Client-side routes need a production fallback to `index.html`. This is not configured yet.

### API

From the root, `bun run dev:api` starts the API and `bun run test:api` runs its tests. The API needs PostgreSQL and `apps/api/.env`; copy `apps/api/.env.example` and replace its placeholders, including `RESEND_API_KEY`, `NOTIFICATION_SECRET_KEY`, and `EVIDENCE_DIR`, which the API requires to start (the example file shows how to generate `NOTIFICATION_SECRET_KEY`). `EVIDENCE_DIR` is the private folder for alarm photos: an absolute path outside the repository and outside any folder a web server serves, for example under `~/.local/share/jagabox/evidence`; the API creates it if it is missing. The running API connects with `DATABASE_URL` as a restricted application role, and Prisma CLI commands such as migrations connect with `MIGRATION_DATABASE_URL` as a separate migration role. Section 1.3 of [`docs/system-design/database.md`](./docs/system-design/database.md#13-local-development-setup) creates the local database and both roles. Percent-encode special characters in a password, such as `@` as `%40` and `$` as `%24`; Bun cuts a raw `$` out of `.env` values. Run from `apps/api/`:

```sh
cd apps/api
bun run db:generate        # generate the Prisma client after cloning or changing the schema
bun run db:migrate:deploy  # apply migrations
bun run db:migrate:dev     # create a new migration; needs SHADOW_DATABASE_URL
bun run master:create --name "Full Name" --email you@example.com  # one-time: create the Master
bun run dev                # start the API with watch mode on http://localhost:3000
bun run start              # start the API without watch mode
bun run build              # bundle to apps/api/dist/
bun run typecheck          # type-check the API
bun run test               # run API unit tests
```

If the API logs Prisma errors on start, check that PostgreSQL is running and reachable at `DATABASE_URL`.

The auth, recovery, profile, account, cleanup, notification, device connection (including the Safe PIN), device telemetry, device event, and evidence tests need a real database and are skipped without one. Point `TEST_DATABASE_URL` at a migrated database whose name ends in `_test`. **Its rows are deleted on every run**, so never use the dev, staging, or production database:

PowerShell (Windows):

```powershell
# Once: create jagabox_test with the same roles as jagabox_dev (database.md, section 1.3).
# From apps/api/, with your own percent-encoded passwords. Single quotes keep PowerShell from reading $.
$env:MIGRATION_DATABASE_URL = 'postgresql://jagabox_dev_migrate:change-me@localhost:5432/jagabox_test'
$env:TEST_DATABASE_URL = 'postgresql://jagabox_dev_app:change-me@localhost:5432/jagabox_test'
bun run db:migrate:deploy
bun run test
Remove-Item Env:MIGRATION_DATABASE_URL, Env:TEST_DATABASE_URL
```

Bash or another POSIX shell:

```sh
# Once: create jagabox_test with the same roles as jagabox_dev (database.md, section 1.3).
# From apps/api/, with your own percent-encoded passwords. Single quotes keep the shell from reading $.
export MIGRATION_DATABASE_URL='postgresql://jagabox_dev_migrate:change-me@localhost:5432/jagabox_test'
export TEST_DATABASE_URL='postgresql://jagabox_dev_app:change-me@localhost:5432/jagabox_test'
bun run db:migrate:deploy
bun run test
unset MIGRATION_DATABASE_URL TEST_DATABASE_URL
```

Implemented routes are listed in section 2.1 of [`docs/system-design/api-contracts.md`](./docs/system-design/api-contracts.md). Other routes there are proposals until implemented.

### Mobile

The Expo app lives in `apps/mobile/`. Sign-in, password recovery, Settings, account management, Telegram (setup, test messages, routing, and delivery history), and Device connection (SmartSafe registration, Device Keys, and the safe PIN) use the real API; setup is for the Master only. Dashboard, Monitoring, Alerts & Events, and Camera & Evidence show real data from the dashboard read API, including the photos and a Master-only photo delete (ticket JB-022). The app does not open the safe. Copy `apps/mobile/.env.example` to `apps/mobile/.env` and set `EXPO_PUBLIC_API_URL` to the API's LAN address. From the root, `bun run dev:mobile` starts the dev server. Run the other commands from `apps/mobile/`:

```sh
cd apps/mobile
bun run start           # start the Expo dev server
bunx expo install <pkg> # add a package at a version that matches the Expo SDK
bunx expo install --check  # check package versions against the SDK
bunx tsc --noEmit       # type-check the app
bun run lint            # ESLint with eslint-config-expo (bun run lint:mobile from the root)
```

### Landing page

The public landing page lives in `apps/landing/`. It is a separate static site with no API, login, cookie, or form, deployed to Vercel so it stays online when the VPS is down. From the root:

```sh
bun run dev:landing     # start its Vite dev server
bun run build:landing   # type-check and build to apps/landing/dist/
bun run test:landing    # check the EN/ID copy and the repository links
```

The GitHub buttons stay disabled until `REPOSITORY_URL` in `apps/landing/src/config.ts` holds the public repository URL. Screenshots go in `apps/landing/public/screens/` and are listed in `apps/landing/src/screens.ts`. On Vercel, set the project's Root Directory to `apps/landing`; `apps/landing/vercel.json` sets the install and build commands, the `dist` output, a few security headers, and skips a build when nothing in `apps/landing` changed since the last successful deployment (the first deployment always builds).

## Deployment

The VPS runs only the web and the API, as two images on GHCR that `.github/workflows/images.yml` builds for `linux/amd64`. A `vX.Y.Z` tag publishes release tags, and a manual run publishes `:staging` and `:sha-<short>`. The web image serves the SPA with the route fallback and proxies `/api` to the API, so everything is on one origin. Migrations run once from the API image with `MIGRATION_DATABASE_URL`, never when the API starts.

[`deploy/README.md`](./deploy/README.md) is the runbook. It covers the env file, the first migration and Master, Compose or rootless Podman with Quadlet, updates and rollbacks, the reverse proxy rules with a Traefik example, and the setup behind a CDN or tunnel for the boards. The production deploy is not set up yet (ticket JB-010, owner part).

CI runs lint, tests, builds, and migrations against a throwaway PostgreSQL on every push to `main` or `staging` and on pull requests.

The landing page is not deployed to the VPS either; Vercel builds it from `apps/landing/`. Its Ignored Build Step (`apps/landing/scripts/vercel-ignore.sh`) skips the build when nothing under `apps/landing/` changed since the last successful deployment, and builds when that commit cannot be read from Vercel's shallow clone.

The mobile app is not deployed to the VPS. It will be built with EAS (not set up yet) as an Android or iOS app, then installed on the phone, and it calls the API at `https://<domain>/api/v1`.

## Configuration and secrets

Never commit real credentials (Telegram bot tokens, device secrets, database credentials, the Resend API key). `.env` files are ignored by Git. `apps/api/.env.example` lists every setting with clearly fake placeholder values. In production, leave out `NODE_ENV=development` so the session cookie stays `Secure`, and set `TRUSTED_PROXY_IP_HEADER` behind the reverse proxy.

## Documentation

- [`AGENTS.md`](./AGENTS.md) — shared rules for coding agents.
- [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md) — repository map, current versus planned.
- [`CHECKLIST.md`](./CHECKLIST.md) — progress for frontend and backend: done, fixes, items to verify, and decisions waiting for team approval.
- [`docs/frontend.md`](./docs/frontend.md) and [`docs/backend.md`](./docs/backend.md) — general engineering and security guidelines.
- [`docs/system-design/`](./docs/system-design/) — architecture, data flow, PostgreSQL conceptual schema, hybrid authentication, authorization, API contracts, the device communication decisions, and the deployment draft.
- [`docs/guides/`](./docs/guides/) — guides for using the system, such as [deregistering the SmartSafe](./docs/guides/smartsafe-deregister.md).
- [`docs/tickets/`](./docs/tickets/) — one work ticket per session, with the workflow in its README.
- [`docs/design/`](./docs/design/) — design handoffs and reference screenshots for each screen (`reference/*.png` are the visual targets).

## License

[MIT](./LICENSE). `apps/mobile/LICENSE` keeps the MIT notice of the Expo template that the mobile app was created from.
