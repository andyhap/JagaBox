# Project Structure — SmartSafe / JagaBox

This tree shows the folders that exist today and the planned locations. Generated folders such as `node_modules/` and `dist/` are left out because install and build commands recreate them.

```text
JagaBox/
├── LICENSE                            # MIT license for the project
├── AGENTS.md                          # Shared coding-agent instructions
├── README.md                          # Project overview and run commands
├── PROJECT_STRUCTURE.md               # This repository map
├── CHECKLIST.md                       # Progress: done, fixes, to verify, pending team decisions
├── package.json                       # Workspace declaration, shared scripts, ESLint tooling
├── bun.lock                           # The only lockfile, shared by every workspace
├── eslint.config.js                   # ESLint config for web, API, and landing (mobile has its own)
├── .github/workflows/ci.yml           # Lint, tests, builds, and migrations on GitHub Actions
├── .github/workflows/images.yml       # Builds the API and web images (linux/amd64) and pushes them to GHCR
├── .dockerignore                      # Keeps secrets and build output out of the image build context
│
├── apps/
│   ├── web/                           # Web dashboard: React + TypeScript + Vite
│   │   ├── package.json               # Web dependencies and scripts
│   │   ├── Containerfile              # Web image: the built SPA behind unprivileged nginx, /api proxied to the API
│   │   ├── deploy/                    # nginx config for the web image (SPA fallback, /api proxy, 1 MB limit)
│   │   ├── index.html                 # Vite HTML entry; applies the saved theme before first paint
│   │   ├── vite.config.ts             # Vite configuration, including the /api dev proxy
│   │   ├── tsconfig*.json             # TypeScript configs
│   │   ├── public/                    # Public assets: favicon.svg, logo.svg (light theme), logo-with-bg.svg (dark theme), icons.svg (unused)
│   │   └── src/
│   │       ├── App.tsx                # Routes; app shell with sidebar, or standalone auth pages
│   │       ├── App.css                # App shell layout
│   │       ├── index.css              # Global styles, light/dark tokens, theme transition, viewport scaling
│   │       ├── main.tsx               # React entry point
│   │       ├── components/            # Shared UI (ui/) and layout (layout/, incl. Page.css buttons)
│   │       ├── lib/                   # API client (api/), session, router, theme, English and Indonesian dictionaries (i18n/), and small helpers
│   │       └── features/              # Screens; dashboard, monitoring, alerts, and camera use the API (JB-019 to JB-021)
│   │           ├── dashboard/         # Route "/"
│   │           ├── monitoring/        # Route "/monitoring"
│   │           ├── alerts/            # Route "/alerts-events"
│   │           ├── camera/            # Route "/camera-evidence"
│   │           ├── settings/          # "/settings" Profile tab (API); "/settings/notifications" (API; Member: history only)
│   │           ├── not-found/         # Any unknown path, shown inside the app shell
│   │           └── auth/              # "/login" and "/forgot-password", connected to the API
│   │
│   ├── api/                           # Backend: Bun + Elysia
│   │   ├── package.json               # API dependencies and scripts
│   │   ├── Containerfile              # API image: non-root, read-only ready; also runs migrations and master:create
│   │   ├── .env.example               # Placeholder environment values
│   │   ├── prisma.config.ts           # Prisma CLI config; connects with MIGRATION_DATABASE_URL
│   │   ├── prisma/                    # schema.prisma and migrations (users, sessions, recovery, audit log, notifications, device registry, heartbeat and telemetry, device events, evidence photos, safe PIN)
│   │   ├── scripts/create-master.ts   # One-time CLI that creates the first Master
│   │   └── src/
│   │       ├── index.ts               # Validates env, opens EVIDENCE_DIR, starts the server, the send queue worker, the cleanup, the Offline sweep, and the photo check
│   │       ├── app.ts                 # Elysia app, safe error handler, GET / and GET /health
│   │       ├── lib/                   # Env, database, errors, request helpers (JSON and raw body size limits), audit log, passwords, session and device tokens, rate limit, session and device guards, mailer, secret box, Telegram client, notification catalogue and messages, event catalogue (codes, severities, categories, payload fields, detail lines, environment limits), evidence store (private photo files), JPEG structure check, safe PIN (format, verifier, sealing, sync status)
│   │       ├── routes/                # HTTP routes: auth, recovery, profile, accounts, notifications, device-connection (settings), device (board routes: whoami, heartbeat, telemetry, events, evidence, config)
│   │       ├── services/              # Account, session, recovery, cleanup, notification (settings, history, send queue), device registry, device telemetry (heartbeat, telemetry, Offline sweep, temperature and humidity checks), device events (device and server events), evidence (photo storage, alarm linking, upload-failure check), and safe PIN (save, device config) logic
│   │       └── generated/             # Prisma client from `bun run db:generate` (not committed)
│   │
│   ├── mobile/                        # Expo (React Native) app; auth and Settings use the API, device status is real, sensor values, events, and evidence are demo data
│   │   ├── package.json               # Mobile dependencies and scripts
│   │   ├── .env.example               # EXPO_PUBLIC_API_URL, the public API address
│   │   ├── AGENTS.md                  # Expo-specific rules for coding agents
│   │   ├── LICENSE                    # MIT notice of the Expo template, keep this file
│   │   ├── app.json                   # Expo configuration
│   │   ├── eslint.config.js           # ESLint via eslint-config-expo, run with `bun run lint:mobile`
│   │   └── src/
│   │       ├── app/                   # Expo Router screens: tabs, and settings/ (profile, accounts, security, notifications, device, language)
│   │       ├── components/            # Shared UI
│   │       ├── features/              # auth, dashboard, monitoring, alerts, camera, settings (incl. Telegram and Device connection)
│   │       └── lib/                   # API client, session, secure storage, biometrics, device status, i18n
│   │
│   └── landing/                       # Public landing page: static React + TypeScript + Vite site on Vercel, no API or login
│       ├── package.json               # Landing dependencies and scripts
│       ├── vercel.json                # Vercel install/build commands, dist output, security headers, one-year cache for hashed assets and fonts, skip unchanged builds
│       ├── index.html                 # HTML entry: theme and reveal set before first paint, boot skeleton, preload of the self-hosted Inter
│       ├── public/                    # logo.svg and logo-with-bg.svg (dark, round background): the landing-only logo without the wordmark; favicon.svg (copy); light/dark WebP screenshots in screens/; Inter (Latin, variable) and its OFL licence in fonts/
│       └── src/
│           ├── content.ts             # Every EN/ID string on the page
│           ├── config.ts              # REPOSITORY_URL; empty keeps GitHub links disabled
│           ├── screens.ts             # Light/dark screenshot per previewed screen
│           ├── language.ts            # Language choice, remembered in the visitor's browser
│           ├── theme.ts               # Light/dark choice and the top-centre circle switch
│           ├── motion.ts              # Eased section scrolling and reveal on scroll
│           ├── navbar.ts              # Geometry of the compact navbar pill (transform values)
│           ├── components/            # Preview frame, GitHub link, status pill, section header, icons
│           ├── sections/              # Navbar, Hero, About, HowItWorks, Features, Demo, TechStack, Faq, Footer
│           └── styles.css             # Dashboard light and dark tokens and the three breakpoints
│
├── deploy/                            # Generic self-hosting files (JB-010), no owner values
│   ├── README.md                      # Runbook: GHCR, env file, migration, Master, update, rollback, reverse proxy, CDN/tunnel
│   ├── compose.yaml                   # API, web, and PostgreSQL for Docker or Podman Compose
│   ├── env.example                    # Every deploy variable with placeholders (copy to deploy/jagabox.env, mode 0600)
│   ├── postgres/init-roles.sh         # Creates the owner, migration, and app roles on the first database start
│   └── quadlet/                       # Rootless Podman units: network, evidence volume, API, web
│
├── firmware/                          # Arduino firmware for the two boards
│   ├── README.md                      # Boards, libraries, wiring, secrets.h, and how to flash
│   ├── esp32/                         # ESP32 Controller: esp32.ino, secrets.example.h (secrets.h is not committed)
│   └── esp32-cam/                     # Camera firmware (to be moved here)
│
└── docs/
    ├── frontend.md                    # General frontend guidelines
    ├── backend.md                     # General backend/API guidelines
    ├── DOCUMENTATION-UPDATE.md        # Record of documentation decisions
    ├── assets/badges/                 # README badges that shields.io has no logo for (Elysia)
    ├── system-design/
    │   ├── architecture.md            # System architecture and decisions
    │   ├── data-flow.md               # Device, API, and user flows
    │   ├── database.md                # Implemented tables and conceptual entities
    │   ├── authentication.md          # Hybrid authentication, session, and password policies
    │   ├── authorization.md           # Master/Member roles and account lifecycle
    │   ├── api-contracts.md           # Implemented and proposed API contracts
    │   ├── device-communication.md    # ESP32/ESP32-CAM to API communication (decided)
    │   └── deployment.md              # GHCR image deploy: decisions and status (JB-010)
    ├── tickets/                       # One work ticket per session (README explains the workflow)
    └── design/                        # Figma design handoff for each screen
        ├── README.md                  # How to use the design references
        ├── reference/                 # Visual targets, one *-reference.png per screen (three for the landing page)
        └── handoffs/                  # One *-design-handoff.md per screen or page
```

## Root package and workspaces

The root `package.json` declares `apps/*` as Bun workspaces, holds the shared ESLint tooling, and offers shortcut scripts. It is not an application. Each app owns its dependencies and scripts in its own `package.json`.

One root `bun.lock` covers every workspace, so do not add a lockfile inside an app. Run `bun install` from the root. The VPS installs only the web and the API, see `README.md`. The landing app is deployed separately to Vercel, with `apps/landing` as its root directory.

## Agent instructions

`AGENTS.md` is the only shared agent-instruction file in this repository. `apps/mobile/AGENTS.md` adds Expo-specific rules for that folder. Do not create or rely on `CLAUDE.md`. Project-specific implementation details belong in `docs/system-design/` or a scoped handoff document.

## Current versus planned

**Current:** Bun workspaces for web, API, mobile, and the landing page, system-design documents, screen handoffs and reference screenshots, Dashboard, Monitoring, Alerts & Events, and Camera & Evidence with real data from the dashboard read API (tickets JB-018 to JB-021), Login, Forgot Password, Settings / Profile, and Settings / Notifications connected to the API, the sidebar status card and header chip showing the real device status from one shared 15 s poll (ticket JB-012), session-based route protection, the device registry API (SmartSafe registration, Device Keys, the device guard, and `GET /api/v1/device/whoami`; its migration `20261130000000_add_device_registry` is applied to the dev, test, and staging databases), the heartbeat and telemetry routes with the Offline sweep (ticket JB-003; migration `20261201000000_add_heartbeat_and_telemetry` applied to the dev, test, and staging databases), the device events route with Telegram notifications for mapped events and the server's temperature and humidity notifications (ticket JB-004; migration `20261202000000_add_device_events` applied to the local dev and test databases and to staging (1 Dec 2026)), the evidence route with private photo storage, Telegram photos, and the `camera.upload_failed` check (ticket JB-005; migration `20261203000000_add_evidence_photos` applied to the local dev and test databases and to staging (1 Dec 2026)), the Safe PIN API (ticket JB-006; migration `20261204000000_add_safe_pin` applied to the local dev and test databases, not yet to staging), light/dark themes, the Expo mobile app with sign-in, password recovery, Settings, account management, the biometric lock, Telegram setup and delivery history, Device connection, and the real device status against the API, and the static landing page in `apps/landing` with light/dark screenshots, the hero comparison slider, and disabled GitHub links.

**Planned, not yet implemented:** the public GitHub link on the landing page, Dashboard, Monitoring, Alerts & Events, and Camera & Evidence connected to real API data, real sensor values, events, and evidence on the mobile Dashboard, Monitoring, Alerts & Events, and Camera & Evidence screens (ticket JB-009), showing and deleting evidence photos in the apps (ticket JB-009), moving the ESP32-CAM firmware into the repository (ticket JB-007), and the production deploy on the VPS (the image and deploy files exist, JB-010). Empty planned folders need not be created until work begins.
