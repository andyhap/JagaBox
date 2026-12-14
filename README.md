<p align="center">
  <img src="apps/web/public/logo-with-bg.svg" width="160" alt="JagaBox logo">
</p>

<p align="center">
  <strong>English</strong> | <a href="README.id.md">Bahasa Indonesia</a>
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

SmartSafe is an IoT safe system built around two ESP32 boards: an ESP32 main controller for RFID card and button-PIN access, door, movement, temperature, and humidity sensing, plus local alarms, and a separate ESP32-CAM that captures photo evidence when an alarm triggers.

This repository contains the web dashboard, backend API, Expo mobile app, static landing page, Arduino firmware, self-hosting deployment files, and system documentation.

> [!NOTE]
> The web dashboard, API, and mobile app are working. The ESP32-CAM already sends heartbeats and alarm photos to the API; the ESP32 Controller firmware is waiting on an update from the hardware team.

## Features

- **Web dashboard (`apps/web/`):** Dashboard, Monitoring, Alerts & Events, Camera & Evidence, Settings (Profile, Notifications, Device Connection), Login, and Forgot Password, with light and dark themes and an English/Indonesian switch.
- **Backend API (`apps/api/`):** sign-in and password recovery through Resend, Master and Member accounts, Telegram notifications with delivery history, SmartSafe registration, a Device Key per board, heartbeat and telemetry, device events, private evidence photos kept for 90 days, Safe PIN sync, and the dashboard read endpoints.
- **Mobile app (`apps/mobile/`):** sign-in, password recovery, a biometric lock, Settings (Profile, Accounts, Telegram, Device Connection), and the four monitoring tabs, all on the same API.
- **Firmware (`firmware/`):** Arduino sketches for the ESP32 Controller and the ESP32-CAM, with wiring and flashing steps.

## Stack

| Part | Technology | Location |
|---|---|---|
| Web dashboard | React + TypeScript + Vite SPA | `apps/web/` |
| Backend API | Bun + Elysia + Prisma | `apps/api/` |
| Mobile app | Expo (React Native) + Expo Router | `apps/mobile/` |
| Landing page | Static React + TypeScript + Vite site | `apps/landing/` |
| Firmware | Arduino on ESP32 and ESP32-CAM | [`firmware/`](./firmware/README.md) |

The backend stores application data in PostgreSQL through Prisma and writes alarm photos to a private `EVIDENCE_DIR` folder outside any web root. Authentication uses server-side PostgreSQL sessions with an `HttpOnly` cookie on the web and an opaque Bearer token on mobile. Hardware boards authenticate over HTTPS with per-board device tokens; see [`docs/system-design/device-communication.md`](./docs/system-design/device-communication.md) and [`docs/system-design/architecture.md`](./docs/system-design/architecture.md).

## Project structure

Generated folders such as `node_modules/` and `dist/` are omitted. All workspaces share a single root `bun.lock`.

```text
JagaBox/
├── AGENTS.md                        # Shared instructions for coding agents
├── LICENSE                          # MIT license
├── README.md                        # Project overview and setup (English)
├── README.id.md                     # Project overview and setup (Indonesian)
├── package.json                     # Bun workspaces, shared scripts, ESLint deps
├── bun.lock                         # Shared lockfile for all workspaces
├── eslint.config.js                 # ESLint config for web, API, and landing
├── shell.nix                        # Pinned Bun toolchain and Prisma engines
├── .dockerignore                    # Excludes secrets and build output from images
├── .github/workflows/
│   ├── ci.yml                       # Lint, tests, builds, and migrations on CI
│   └── images.yml                   # Builds API and web images (linux/amd64) to GHCR
│
├── apps/
│   ├── web/                         # Web dashboard (React + Vite SPA)
│   │   ├── Containerfile            # Production image: unprivileged nginx + /api proxy
│   │   ├── deploy/                  # nginx SPA fallback and proxy config
│   │   └── src/
│   │       ├── components/          # Shared UI and layout shell
│   │       ├── features/            # dashboard, monitoring, alerts, camera, settings, auth
│   │       └── lib/                 # API client, session, router, theme, EN/ID i18n
│   │
│   ├── api/                         # Backend API (Bun + Elysia)
│   │   ├── Containerfile            # Non-root API image (also runs migrations and CLI)
│   │   ├── .env.example             # Environment variable placeholders
│   │   ├── prisma/                  # Prisma schema and SQL migrations
│   │   ├── scripts/create-master.ts # One-time CLI to create the initial Master account
│   │   └── src/
│   │       ├── routes/              # Auth, recovery, settings, dashboard, and device routes
│   │       ├── services/            # Business logic, notifications, telemetry, evidence, PIN
│   │       └── lib/                 # Env validation, DB, tokens, rate limits, Telegram, mailer
│   │
│   ├── mobile/                      # Expo (React Native) app
│   │   ├── .env.example             # EXPO_PUBLIC_API_URL placeholder
│   │   ├── AGENTS.md                # Expo-specific agent guidelines
│   │   ├── LICENSE                  # Expo template MIT notice
│   │   └── src/
│   │       ├── app/                 # Expo Router screens (tabs and settings)
│   │       ├── components/          # Shared UI components
│   │       ├── features/            # auth, dashboard, monitoring, alerts, camera, settings
│   │       └── lib/                 # API client, secure token storage, biometrics, i18n
│   │
│   └── landing/                     # Public static landing page (deployed to Vercel)
│       ├── vercel.json              # Vercel build config, security headers, cache rules
│       ├── public/                  # Logo, light/dark screenshots, self-hosted Inter font
│       └── src/                     # EN/ID copy, theme switch, sections, preview frames
│
├── deploy/                          # Self-hosting files for the VPS
│   ├── README.md                    # Deployment, migration, backup, and rollback runbook
│   ├── compose.yaml                 # Docker or Podman Compose (API, web, PostgreSQL)
│   ├── env.example                  # Deployment env placeholders
│   ├── postgres/init-roles.sh       # Initializes owner, migration, and app DB roles
│   └── quadlet/                     # Rootless Podman Quadlet unit files
│
├── firmware/                        # Arduino sketches for the two boards
│   ├── README.md                    # Board setup, libraries, wiring, and flashing steps
│   ├── TLS.md                       # HTTPS/TLS requirements for the boards
│   ├── esp32/                       # ESP32 Controller sketch and secrets.example.h
│   └── esp32-cam/                   # ESP32-CAM sketch and secrets.example.h
│
└── docs/
    ├── frontend.md                  # Frontend engineering and security guidelines
    ├── backend.md                   # Backend engineering and security guidelines
    ├── guides/                      # Operational guides (e.g. deregistering a SmartSafe)
    └── system-design/               # Architecture, data flow, DB, auth, API, device specs
```

## Requirements

- [Bun](https://bun.com/) 1.4.3, the version pinned in `shell.nix` and `.github/workflows/ci.yml`.
- PostgreSQL (developed against version 18 locally).
- A [Resend](https://resend.com/) API key for a verified sending domain (used for password recovery emails).

### Installing Bun 1.4.3

Use the exact version. Another Bun release can read or write `bun.lock` differently, so `bun install --frozen-lockfile` may fail or behave unlike CI.

**With Nix (optional):** run `direnv allow` once. [direnv](https://direnv.net/) loads `shell.nix`, which provides Bun 1.4.3 and the Prisma engines from nixpkgs. Without direnv, prefix commands with `nix-shell --run '...'`. If Nix is not installed, `.envrc` does nothing.

**Without Nix (Ubuntu, macOS, or another Linux):** install the pinned release with Bun's official script. It installs to `~/.bun` and replaces a Bun already installed there:

```sh
curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.3"
bun --version   # must print 1.4.3
```

**Windows (PowerShell):**

```powershell
iex "& {$(irm https://bun.sh/install.ps1)} -Version 1.4.3"
bun --version
```

If `bun --version` still prints another version, an older Bun earlier in your `PATH` (from npm, snap, or Homebrew) is being used; remove it or put `~/.bun/bin` first. Avoid `bun upgrade` in this project, because it moves you off the pinned version. A version manager such as mise also works, as long as it selects 1.4.3.

## Getting started

Install dependencies for all workspaces from the repository root:

```sh
bun install --frozen-lockfile
```

Do not run a plain `bun install` or modify `bun.lock` unless you are changing dependencies intentionally.

### Web dashboard

Every web route requires an active session, so start the API first. From the repository root:

```sh
bun run dev      # Vite dev server; proxies /api to the API
bun run build    # type-check and build to apps/web/dist/
bun run lint     # run ESLint
bun run test     # run frontend unit tests under apps/web/src/
bun run preview  # preview the production build
```

To point the web dev server at a remote or shared API instead of localhost, copy `apps/web/.env.example` to `apps/web/.env.local` and set `API_PROXY_TARGET`. Use Chrome or Firefox for local proxy development, because Safari can reject the `Secure` session cookie over local HTTP.

| Route | Screen |
|---|---|
| `/` | Dashboard |
| `/monitoring` | Monitoring |
| `/alerts-events` | Alerts & Events |
| `/camera-evidence` | Camera & Evidence |
| `/settings` | Settings / Profile |
| `/settings/notifications` | Settings / Notifications (Members see delivery history only) |
| `/settings/device-connection` | Settings / Device Connection (Master manages registration, keys, and Safe PIN; Members see status) |
| `/login` | Login, including required first-login password change |
| `/forgot-password` | Forgot Password (recovery codes sent through Resend) |
| Any other path | Page not found inside the app shell (signed-out visitors are sent to `/login`) |

### Backend API

From the repository root, `bun run dev:api` starts the API and `bun run test:api` runs its tests.

Before starting the API, copy `apps/api/.env.example` to `apps/api/.env` and replace all placeholder values, including `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFICATION_SECRET_KEY`, and `EVIDENCE_DIR`. Set `EVIDENCE_DIR` to an absolute path outside the repository and outside any directory served by a web server (for example `~/.local/share/jagabox/evidence`); the API creates the folder if it does not exist.

The runtime API connects through `DATABASE_URL` using a restricted application role, while Prisma CLI commands connect through `MIGRATION_DATABASE_URL` using a separate migration role. Section 1.3 of [`docs/system-design/database.md`](./docs/system-design/database.md#13-local-development-setup) documents creating the local database and both roles. Percent-encode special characters in database passwords (`@` as `%40`, `$` as `%24`), because Bun strips raw `$` characters from `.env` values.

From `apps/api/`:

```sh
cd apps/api
bun run db:generate                                              # generate Prisma client
bun run db:migrate:deploy                                        # apply migrations
bun run db:migrate:dev                                           # create a migration (requires SHADOW_DATABASE_URL)
bun run master:create --name "Full Name" --email you@example.com # one-time: create the Master account
bun run dev                                                      # start API in watch mode on http://localhost:3000
bun run start                                                    # start API without watch mode
bun run build                                                    # bundle to apps/api/dist/
bun run typecheck                                                # type-check the API
bun run test                                                     # run API tests
```

Integration tests for auth, recovery, profile, accounts, notifications, device connection, Safe PIN, telemetry, events, and evidence require a real PostgreSQL test database and are skipped without one. Point `TEST_DATABASE_URL` at a migrated database whose name ends in `_test`. **All rows in the test database are deleted on every run**, so never point it at dev, staging, or production.

PowerShell (Windows):

```powershell
# Once: create jagabox_test with the same roles as jagabox_dev (database.md, section 1.3).
# Run from apps/api/ with percent-encoded passwords. Single quotes prevent PowerShell from expanding $.
$env:MIGRATION_DATABASE_URL = 'postgresql://jagabox_dev_migrate:change-me@localhost:5432/jagabox_test'
$env:TEST_DATABASE_URL = 'postgresql://jagabox_dev_app:change-me@localhost:5432/jagabox_test'
bun run db:migrate:deploy
bun run test
Remove-Item Env:MIGRATION_DATABASE_URL, Env:TEST_DATABASE_URL
```

Bash or POSIX shell:

```sh
# Once: create jagabox_test with the same roles as jagabox_dev (database.md, section 1.3).
# Run from apps/api/ with percent-encoded passwords. Single quotes prevent shell expansion of $.
export MIGRATION_DATABASE_URL='postgresql://jagabox_dev_migrate:change-me@localhost:5432/jagabox_test'
export TEST_DATABASE_URL='postgresql://jagabox_dev_app:change-me@localhost:5432/jagabox_test'
bun run db:migrate:deploy
bun run test
unset MIGRATION_DATABASE_URL TEST_DATABASE_URL
```

Implemented API routes are documented in section 2.1 of [`docs/system-design/api-contracts.md`](./docs/system-design/api-contracts.md).

### Mobile app

Copy `apps/mobile/.env.example` to `apps/mobile/.env` and set `EXPO_PUBLIC_API_URL` to the API address reachable from your device. The mobile app monitors the safe and manages settings (Master-only for setup); it cannot unlock the safe.

From the repository root, `bun run dev:mobile` starts the Expo dev server and `bun run lint:mobile` runs ESLint. From `apps/mobile/`:

```sh
cd apps/mobile
bun run start              # start Expo dev server
bunx expo install <pkg>    # install a package matched to the Expo SDK
bunx expo install --check  # verify package versions against the SDK
bunx tsc --noEmit          # type-check the app
bun run lint               # run ESLint with eslint-config-expo
```

### Landing page

`apps/landing/` is a standalone static site with no API calls, login, or cookies, deployed separately to Vercel so it remains online even when the VPS is down. From the repository root:

```sh
bun run dev:landing     # start Vite dev server
bun run build:landing   # type-check and build to apps/landing/dist/
bun run test:landing    # verify EN/ID copy and repository links
```

GitHub buttons stay disabled until `REPOSITORY_URL` in `apps/landing/src/config.ts` is set to the public repository URL. On Vercel, set the project Root Directory to `apps/landing`; `apps/landing/vercel.json` defines the build commands, output directory, security headers, and an ignore rule (`apps/landing/scripts/vercel-ignore.sh`) that skips builds when nothing inside `apps/landing/` changed.

## Deployment

The VPS runs the web dashboard, backend API, and PostgreSQL. `.github/workflows/images.yml` builds two `linux/amd64` container images and publishes them to GHCR (`vX.Y.Z` tags for releases; manual dispatch publishes `:staging` and `:sha-<short>`). The web image serves the SPA with an `index.html` route fallback and proxies `/api` to the API on the same origin. Database migrations run explicitly from the API image using `MIGRATION_DATABASE_URL`, never automatically at server startup.

See [`deploy/README.md`](./deploy/README.md) for the full runbook: environment setup, initial migration and Master creation, Docker/Podman Compose or rootless Podman with Quadlet, updates, rollbacks, reverse proxy configuration (with a Traefik example), and CDN/tunnel considerations for hardware boards.

CI (`.github/workflows/ci.yml`) runs lint, unit tests, builds, and Prisma migrations against a disposable PostgreSQL instance on pull requests and pushes to `main` or `staging`.

The mobile app is built separately (via EAS Build) and talks to the API at `https://<domain>/api/v1`.

## Configuration and secrets

Never commit real credentials, Telegram bot tokens, device keys, database passwords, or Resend API keys. `.env` files and firmware `secrets.h` files are ignored by Git. Use `apps/api/.env.example`, `deploy/env.example`, and `firmware/*/secrets.example.h` as templates.

In production, omit `NODE_ENV=development` so session cookies keep the `Secure` attribute, and configure `TRUSTED_PROXY_IP_HEADER` when running behind a reverse proxy.

## Documentation

- [`AGENTS.md`](./AGENTS.md): shared rules for coding agents.
- [`docs/frontend.md`](./docs/frontend.md) and [`docs/backend.md`](./docs/backend.md): frontend and backend engineering guidelines.
- [`docs/system-design/`](./docs/system-design/): architecture, data flow, PostgreSQL schema, hybrid authentication, authorization, API contracts, device communication, deployment, and security review.
- [`docs/guides/`](./docs/guides/): operational guides, including [deregistering a SmartSafe](./docs/guides/smartsafe-deregister.md).
- [`deploy/README.md`](./deploy/README.md): VPS deployment runbook.
- [`firmware/README.md`](./firmware/README.md): hardware wiring, libraries, and flashing instructions.

## License

[MIT](./LICENSE). `apps/mobile/LICENSE` preserves the MIT notice from the Expo template used to initialize the mobile app.
