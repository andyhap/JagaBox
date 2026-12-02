# SmartSafe Architecture

**Status:** Project-specific design draft. Confirmed facts, proposals, and unresolved decisions are distinguished explicitly. This document describes the product boundary and responsibilities; it does not claim that a prototype or a proposed integration is already implemented.

## 1. Purpose and document relationships

SmartSafe is an IoT safe project for protecting valuables with access control, local alarm behavior, environmental/movement monitoring, event logging, and photo evidence where available.

Use this folder as the project-specific design source:

- `architecture.md` — system boundaries, responsibilities, product/UX scope, and architecture decisions.
- `data-flow.md` — how events and data move between users, the device, the Bun + Elysia API, storage, and notification destinations.
- `database.md` — conceptual data entities and persistence rules for PostgreSQL with Prisma. The account, notification, device registry, telemetry, event, and evidence photo tables are implemented; the rest is conceptual.
- `authentication.md` — hybrid Web/Mobile authentication, session, and password policies.
- `authorization.md` — Master/Member roles, account lifecycle, and permission rules.
- `api-contracts.md` — proposed HTTP API operations and contract requirements; proposed routes are not contracts until agreed and implemented.
- `device-communication.md` — how the ESP32 and ESP32-CAM talk to the API and to each other: transport, events, tokens, safe PIN sync, photos, and notification limits. Decided on 25 Nov 2026; only implementation details remain.
- `deployment.md` — deployment plan: prebuilt images on GHCR, pulled manually on the VPS, plus a compose file for self-hosting. Repository files implemented (JB-010); the production deploy is not set up yet.

Shared instructions remain separate:

- Root `AGENTS.md` defines the shared agent workflow, change discipline, and baseline security.
- `docs/frontend.md` defines general frontend engineering principles.
- `docs/backend.md` defines general backend/API principles.
- Root `CHECKLIST.md` tracks progress, items to verify, and decisions waiting for team approval. It does not replace these design documents.

For implementation, read the shared instructions first, then the relevant project-specific design. If a material design gap remains, do not fill it with an unapproved assumption.

## 1.1 Current repository and implementation status

The repository uses this layout by design:

- `apps/web/`: React + TypeScript + Vite frontend.
- `apps/api/`: Bun + Elysia backend workspace with its own `package.json`.
- `apps/mobile/`: Expo (React Native) app with Expo Router.
- `apps/landing/`: static public landing page (React + TypeScript + Vite), meant for Vercel rather than the VPS.
- Root `bun.lock`: Bun dependency lockfile for the repository/workspaces.
- `docs/`: shared engineering guidance and these project-specific system-design documents.
- `AGENTS.md`: the single shared coding-agent instruction file.

The frontend implements the Dashboard, Monitoring, Alerts & Events, Camera & Evidence, Settings / Profile, Settings / Notifications, Login, and Forgot Password screens, with light and dark themes. Login, Forgot Password, Settings / Profile, Settings / Notifications, and Settings / Device Connection use the real API, and every app page requires a session. Dashboard, Monitoring, Alerts & Events, and Camera & Evidence show real data from the dashboard read API (tickets JB-018 to JB-021, 3 Dec 2026), polled every 15 s, with Stale and Offline states; the Master can delete a photo. On Settings / Notifications the Master saves the Telegram bot and group, sends test messages, and sets routing; a Member sees the delivery history only. The Settings / Device Connection page (`/settings/device-connection`, ticket JB-011, 1 Dec 2026) uses the Device Connection API: the Master manages Device Keys and the safe PIN, and a Member sees the status sections only. The sidebar status card and the header status chip show the ESP32 Controller's Device Status from the same API (ticket JB-012, 1 Dec 2026): one shared store polls every 15 s while the user is signed in, and the Device Connection page reads that store instead of running its own loop. The web app is available in English and Indonesian (ticket JB-016, 1 Dec 2026): a header switch, the browser language as the default, and the choice kept in the browser; Telegram messages and API texts stay English.

The API implements authentication, sessions, password recovery, profile, account management, Telegram notification settings, test messages, routing, delivery history, and a send queue on PostgreSQL. Since ticket JB-002 (30 Nov 2026) it also has the device registry (one SmartSafe, its two boards, and their Device Keys), the device guard for `/api/v1/device/*` with `GET /api/v1/device/whoami`, and the Device Connection settings routes; their migration is applied to the development, test, and staging databases. Ticket JB-003 (code written 30 Nov 2026) adds `POST /api/v1/device/heartbeat` and `POST /api/v1/device/telemetry`, a sweep every 15 s that marks a silent board Offline, `device.connectivity` messages for each board going offline and coming back, 90-day telemetry retention, and diagnostics facts in the Device Connection status; its migration `20261201000000_add_heartbeat_and_telemetry` is applied to the dev, test, and staging databases. Ticket JB-004 (30 Nov 2026) adds `POST /api/v1/device/events` (ESP32 Controller only, idempotent on `event_id`), the `device_events` table (kept 365 days) that also holds the server's offline, online, temperature, and humidity events, the mapping of device events to Telegram categories, and the server-side temperature and humidity notifications; its migration `20261202000000_add_device_events` is applied to the local dev and test databases and to staging (1 Dec 2026). Ticket JB-005 (decided 30 Nov 2026, implemented 1 Dec 2026) adds `POST /api/v1/device/evidence` (ESP32-CAM only, one JPEG per request), private photo storage under `EVIDENCE_DIR` with the `evidence_photos` table (kept 90 days), linking photos to their alarm, alarm photos sent to Telegram with `sendPhoto`, a check every 15 s that raises `camera.upload_failed` when a photo alarm gets no photo within 60 s, and the photo facts in Device Diagnostics; its migration `20261203000000_add_evidence_photos` is applied to the local dev and test databases and to staging (1 Dec 2026). `api-contracts.md` section 2.1 lists the routes. The apps cannot show photos yet: the read routes and file serving are JB-009.

The web, API, and PostgreSQL will be hosted on one VPS. No production deployment, server configuration, environment variables, database, or device communication path is configured by these documents.

## 2. Product scope

### Confirmed

- Product name: **SmartSafe**.
- The dashboard focuses on **one SmartSafe** rather than a fleet of safes.
- **ESP32** is the main controller; **ESP32-CAM** is a separate camera device.
- Access needs a valid RFID card followed by a PIN entered on four push buttons (B1–B4); then the solenoid unlocks. The firmware has a 4-digit PIN today; it becomes a 6-digit PIN set by the Master. The fixed rules are in section 6.1 (confirmed by the hardware team on 25 Nov 2026).
- Bun + Elysia is the backend/API.
- Frontend: React + TypeScript + Vite single-page application (SPA).
- Alarm thresholds/rules are fixed by the project team for dashboard users. The dashboard must not expose editable threshold controls.
- Settings areas: Profile, Notifications, Device Connection. Account management is part of Profile; there is no separate Manage Accounts tab and no Alert Rules tab.
- Master account can add and remove member accounts. The master account itself must not be removable through the account list. Permissions and provisioning are defined in [`authorization.md`](./authorization.md).
- Telegram is the only planned notification integration: one bot sends to one configured group. Routing decides whether an event is delivered to that group, not whether the fixed alarm rule triggers.
- Remote solenoid unlock from the dashboard is not in scope unless the team explicitly approves it later. The mobile app does not open the safe either: the project owner removed that on 5 Nov 2026 ([`data-flow.md`](./data-flow.md), section 2.3).

### Not confirmed as working features

Figma frames, prototype links, sample readings, mock event rows, placeholder statuses, and proposed API routes are design artifacts. They are not evidence that authentication, OTP email, account lifecycle, device connectivity, notification delivery, sensor ingestion, or photo storage is implemented.

## 3. High-level architecture

```mermaid
flowchart LR
  subgraph Device[SmartSafe device]
    RFID[RFID reader]
    BTN[Physical button]
    REED[Reed switch]
    MPU[MPU6050]
    SHT[SHT31]
    ESP[ESP32 main controller]
    CAM[ESP32-CAM]
    SOL[Solenoid]
    BUZ[Buzzer]
    LED[RGB LED]
    TFT[TFT display]
    RFID --> ESP
    BTN --> ESP
    REED --> ESP
    MPU --> ESP
    SHT --> ESP
    ESP --> SOL
    ESP --> BUZ
    ESP --> LED
    ESP --> TFT
  end
  ESP -. "HTTPS POST + device token" .-> API[Bun + Elysia API]
  CAM -. "HTTPS POST photos + device token" .-> API
  WEB[React + TypeScript + Vite SPA] -->|HTTP API proposal| API
  API --> DB[(PostgreSQL)]
  API -. "private photo storage" .-> STORE[(Private VPS directory or volume)]
  API -. "server-side delivery to one configured group" .-> TG[Telegram]
  ESP -. "UART: CAPTURE:PINTU / GUNCANG / AKSES" .- CAM
```

This is a conceptual diagram, not a final network topology or wiring diagram. Transport (HTTPS), the ESP32-to-ESP32-CAM link (UART), polling, and photo storage (a private VPS directory or volume) are decided in `device-communication.md`. It intentionally leaves the exact payload fields and endpoint shapes unresolved.

## 4. Responsibilities and trust boundaries

### ESP32 main controller

- Read physical inputs and sensors: RFID reader, button, reed switch, MPU6050, and SHT31.
- Apply the fixed access and alarm rules in section 6.1 on the device itself. The implementation must match that table.
- A valid RFID card followed by the correct PIN on the push buttons (4 digits today, 6 digits once the Master sets it) unlocks the solenoid; the full rules are in section 6.1.
- Drive the solenoid, buzzer, RGB LED, and TFT according to the approved local behavior.
- Send heartbeats (30 s), telemetry (60 s), and events over HTTPS with its device token, keeping about 50 unsent events in flash while offline (`device-communication.md` sections 3 and 5).
- Physical access safety must not depend on the dashboard successfully rendering or the internet being available. Access, alarm, buzzer, and display keep working locally when Wi-Fi or the server is down.

### ESP32-CAM

- Capture 2–3 VGA JPEG photos only when the ESP32 sends `CAPTURE:PINTU`, `CAPTURE:GUNCANG`, or `CAPTURE:AKSES` over UART, and answer `OK` or `ERR`.
- Upload the photos to the API itself over HTTPS with its own device token, and send heartbeats like the ESP32 (`device-communication.md` section 6).
- Do not assume live video/streaming is available; current UX is a photo evidence gallery.

### Bun + Elysia backend/API

- Own server-side authentication and authorization, account management, data validation, telemetry/event ingestion, query APIs, notification-provider integration, and evidence metadata.
- Persist data only after the database schema is agreed.
- Keep the Telegram bot token, device credentials, and other secrets server-side.
- Return verified connection/delivery status; the frontend must not mark an operation successful until the backend reports a verifiable result.

### Frontend SPA

- Display current state, historical readings, alerts/events, evidence metadata, account settings, notification destinations, and device-connection placeholders using approved API data.
- Never invent live telemetry or present sample Figma values as live device data.
- Represent missing/stale/unverified data distinctly from safe/normal status.
- Do not make authorization decisions solely in the UI; the Bun + Elysia API is the trusted server-side boundary.
- Do not implement remote unlock unless explicitly approved.
- Show every screen in English or Indonesian (ticket JB-016, 1 Dec 2026). The typed dictionary in `apps/web/src/lib/i18n/` (`en.ts` is the key source, `id.ts` has the same keys) is read with `useT()`. The EN/ID switch sits in the header before the theme toggle. The first visit follows the browser language (`id…` gives Indonesian, anything else English), and the choice is kept only in the browser (`localStorage` key `smartsafe-language`); nothing is sent to the API. Switching sets `<html lang>` and the tab title without a reload. Known API error codes and field messages are translated in `lib/api/localize.ts`, and the server text is only a fallback. Dates follow the language and stay WIB, and readings use the language's decimal mark.

### Public landing page

- A separate static app in `apps/landing/` (React + TypeScript + Vite), in the same repository and Bun workspace. Decided by the project owner and built on 7 Nov 2026. Previews show "Screenshot coming soon" until real screenshots are added.
- Deployed to Vercel, not the VPS, so the page stays online for presentations and the portfolio when the VPS is down.
- Branding only: it calls no API, sets no cookie, has no form or login, and never links to the dashboard. It depends on neither `apps/web` nor `apps/api`; the logo and screenshots are copied into it.
- Light and dark themes (dark added on 9 Nov 2026, with the dashboard's dark colours), English and Indonesian copy, and static screenshots as previews. GitHub links stay disabled until the repository is public. Details: `docs/design/handoffs/landing-page-design-handoff.md`.

### Database and evidence storage

- PostgreSQL will hold application records, telemetry/event metadata, account records, routing settings, and evidence metadata, accessed through Prisma. The account, notification, and device registry tables exist, `telemetry_readings` exists (JB-003; kept 90 days), `device_events` exists (JB-004; kept 365 days), and `evidence_photos` exists (JB-005; kept 90 days).
- Image binaries live in a private directory or volume on the VPS, in backups, and are deleted 90 days after they are received (decided 25 Nov 2026); the database stores a storage key and metadata rather than embedding binary images in event rows. Since JB-005 the directory is `EVIDENCE_DIR`, the key is `<yyyy>/<mm>/<uuid>.jpg` made by the server, and the reverse proxy never serves it (`api-contracts.md` section 9, `deployment.md` section 5). How the API serves photos to the apps (signed URL or an authorized route) is still open (JB-009).

## 5. Technology decisions

| Area | Current decision | Status / notes |
|---|---|---|
| Web frontend | React + TypeScript + Vite SPA in `apps/web/` | CONFIRMED technology choice; Login, Forgot Password, Settings / Profile, Settings / Notifications, Settings / Device Connection, Dashboard, Monitoring, Alerts & Events, and Camera & Evidence use the API (JB-018 to JB-021) |
| Mobile frontend | Expo (React Native) with Expo Router, in `apps/mobile/` (native UI; not a WebView wrapper) | CONFIRMED by the team; Dashboard, Monitoring, Alerts & Events, and Camera & Evidence use the dashboard read API (JB-022, 3 Dec 2026); sign-in, temporary-password change, password recovery, sign-out, Settings, account management, and the biometric lock use the real API, with the session token in `expo-secure-store`. Settings > Notifications shows the Telegram delivery history to both Master and Member (`GET /api/v1/settings/notifications/deliveries`), and the Master sets up Telegram, sends test messages, and edits the routing there. Settings > Device connection lets the Master register the SmartSafe, create, rotate, and revoke Device Keys, and set the safe PIN; a Member sees the status only. The Dashboard, Monitoring, and Camera & Evidence show the real device status (`GET /api/v1/settings/device-connection`, polled every 15 s); sensor values, Alerts & Events, and evidence are labeled sample data (JB-009) |
| Backend | Bun + Elysia API in `apps/api/` | CONFIRMED technology choice; authentication, recovery, profile, account, and Telegram notification routes (settings, test message, routing, delivery history, and a send queue), the device guard with `GET /api/v1/device/whoami`, the Device Connection settings routes, the heartbeat and telemetry routes (JB-003), the events route with the temperature and humidity notifications (JB-004), and the evidence upload with Telegram photos and the `camera.upload_failed` check (JB-005) are implemented, see `api-contracts.md` section 2.1 |
| Main controller | ESP32 | CONFIRMED |
| Camera board | ESP32-CAM, separate device | CONFIRMED |
| Database engine | PostgreSQL on the project VPS | CONFIRMED by project owner; version and backups still need decisions |
| ORM and migrations | Prisma in `apps/api/` | CONFIRMED by project owner; installed at 7.10.1, migrations in `apps/api/prisma/migrations/` |
| Device-to-server transport | HTTPS `POST` from the ESP32 and ESP32-CAM to the API over normal Wi-Fi, with a per-board token flashed into the Arduino firmware | CONFIRMED by project owner (25 Nov 2026); intervals are decided, the token check and its rate limits are implemented (JB-002), heartbeat and telemetry (JB-003), events (JB-004), and the evidence upload (JB-005) are implemented, see [`device-communication.md`](./device-communication.md) |
| ESP32-to-CAM transport | UART text commands (`CAPTURE:...`, answered `OK`/`ERR`); the camera uploads photos to the API itself | CONFIRMED by the hardware team (25 Nov 2026), see [`device-communication.md`](./device-communication.md) section 6 |
| Live updates | Polling every 15 s on pages with live data; readings older than 3 min are Stale | CONFIRMED by project owner (25 Nov 2026); SSE may be considered later |
| Hosting / deployment | One VPS for the web, API, and PostgreSQL; one domain with the web at `/` and the API at `/api` behind a reverse proxy | CONFIRMED direction, not deployed. Ubuntu 24.04 with rootless Podman containers and Traefik as the reverse proxy; staging is reached through Tailscale. Production is public (the boards use it) and may sit behind a CDN or tunnel. API and web images on GHCR with generic deploy files in `deploy/` (JB-010, 2 Dec 2026). Backups still need a decision before real data |
| Evidence storage | Private directory or volume on the VPS (`EVIDENCE_DIR`), in backups, kept 90 days; Master and Member can view, only the Master deletes | CONFIRMED by project owner (25 Nov 2026); storage, upload, and Telegram photos implemented (JB-005, 1 Dec 2026), viewing and deleting in the apps not yet (JB-009), see [`device-communication.md`](./device-communication.md) section 6 |
| Email service for password recovery | Resend, called through its HTTP API from the backend | CONFIRMED by project owner; sends from `no-reply@malp.web.id` on the verified domain; recovery policy is in [`authentication.md`](./authentication.md) |

The initial Vite SPA decision avoids introducing a separate Next.js runtime without an established need. It does not guarantee low memory usage by itself; charting libraries, polling frequency, bundle size, and retained data still need to be controlled.

The repository is a monorepo: `apps/web/`, `apps/api/`, `apps/mobile/`, and `apps/landing/` are Bun workspaces with one root `bun.lock`. Each app declares its own dependencies and scripts, and the root `package.json` holds only the workspace list, shared ESLint tooling, and shortcut scripts. Bun's workspace support allows a repository to manage multiple packages from a root lockfile.

The VPS will run only the web and the API, installed with `bun install --filter` so it never downloads the Expo packages. They run as two images from GHCR (`apps/api/Containerfile`, `apps/web/Containerfile`); the web image serves the SPA and proxies `/api` to the API, so the browser sees one origin. The decisions are in [`deployment.md`](./deployment.md) and the runbook in [`deploy/README.md`](../../deploy/README.md) (JB-010, 2 Dec 2026). The mobile app is built with EAS and calls the same API over HTTPS.

On the VPS, the reverse proxy terminates HTTPS, serves the built Vite assets with a route fallback to `index.html`, and forwards `/api` to the Bun process. PostgreSQL runs in a rootless Podman container named `postgres` under its own Linux user, and the reverse proxy and the apps run under separate users. Rootless Podman networks cannot be shared across Linux users, so how the API reaches PostgreSQL is decided with the VPS layout. Administrators reach PostgreSQL through Tailscale, and its port is never open to the public internet. The API connects with `DATABASE_URL` as a restricted application role, and Prisma migrations connect with `MIGRATION_DATABASE_URL` as a separate migration role. Local `bun run dev` with `.listen(3000)` is the development path, not proof of a production deployment.

References:
- Bun Workspaces: https://bun.com/docs/pm/workspaces

## 5.1 Confirmed account and authentication decisions

The following decisions are confirmed and must be treated as requirements by implementation agents:

| Area | Confirmed decision |
|---|---|
| Database | PostgreSQL |
| Web authentication | HTTPS + server-managed session carried in an `HttpOnly` cookie |
| Mobile authentication | HTTPS + `Authorization: Bearer <opaque-session-token>` for Expo (React Native) |
| Session authority | Server-side session records in PostgreSQL; web and mobile use the same identity/session validation service |
| Token storage on mobile | Platform secure storage backed by Android Keystore / iOS Keychain; never ordinary AsyncStorage for session tokens |
| Master account cardinality | Exactly one Master account per SmartSafe installation/workspace |
| Member provisioning | Master creates Member accounts using a temporary password |
| First login | Member must change the temporary password before normal application use |
| Member permissions | Read-only |
| Member removal | Soft delete / deactivate; preserve records needed for audit/history |
| Master protection | The sole Master cannot be removed through account-management operations |
| Master bootstrap | One-time protected CLI command; no public Master registration |
| Email | Unique among active accounts; read-only until a verification flow exists |
| Temporary password | Generated by the server, shown once to the Master, expires after 24 hours |
| Member self-service | Can change own password and sign out; cannot edit name or email |
| Password forms | Change password opens as a modal in Settings; the required first-login form is an overlay on `/login` |

Full details are in [`authentication.md`](./authentication.md) and [`authorization.md`](./authorization.md).

### Hybrid authentication behavior

**Web:** after successful login, the backend creates a server-side session and sets its opaque session token in a host-only cookie with `HttpOnly`, `Secure` in production, `SameSite=Lax`, and `Path=/api`. Browser requests carry the cookie automatically. State-changing cookie-authenticated requests require a CSRF token in a request header. Web and API share one origin, so the web client needs no CORS.

**Mobile:** after successful login, the backend returns an opaque random session token in the response body. The React Native app stores it using platform secure storage and sends it as `Authorization: Bearer <token>` on protected requests. The server stores only a cryptographic hash of the token, not the raw token.

Both transports resolve to the same server-side session and user identity. The backend must validate session existence, expiry, revocation, and account status on protected requests. Logout revokes the current server-side session; the client also clears its local cookie/token state. Never put session tokens in URLs or logs.

This is not a requirement to use JWT. The agreed mobile Bearer token is an opaque random token, not a self-contained JWT. Cookie and Bearer are transport mechanisms for the same session authority.

### Session policy

- Sessions last 7 days, or 30 days with web `Remember me`, with no idle timeout.
- Multiple concurrent sessions are allowed, with no session limit.
- A password change revokes all other sessions of that user; the current session stays active.
- Token rotation is still TBD. Do not silently add it in code; document and approve it first.

## 6. Hardware and sensor catalog

The following are read from the team's notes. Pin mapping, electrical requirements, protocols, timing, and final alarm mapping are not specified here.

| Component | Intended role | Open detail |
|---|---|---|
| RFID reader and tag/card | First access step: a valid card | Card enrollment |
| Four push buttons (B1–B4) | PIN after a valid card (4 digits today, 6 digits set by the Master) | Button debounce: buttons are often missed (being fixed by the hardware team) |
| MPU6050 | Shock sensing: alarm above 0.35 g | Tuning the 0.35 g limit on the real safe |
| Reed switch | Door open/closed detection; closing the door locks the safe; the only physical lock-related sensor | — |
| SHT31 | Temperature and humidity, shown on the TFT and sent as telemetry; no local alarm; sent every 60 s | Tuning the server-side limits (`device-communication.md` section 9) |
| ESP32-CAM | 2–3 VGA JPEG photos per alarm, uploaded to the API one per request | Tuning the photo size limit (300 KB starting value) |
| TFT | Local status display, including temperature and humidity | — |
| Solenoid | Physical locking mechanism; lock state is a software variable only | Driver/power and fail-safe behavior (a microswitch on the bolt is a possible improvement) |
| Buzzer | Local audio alarm on the three alarm conditions; sounds until a correct card or PIN | Sound pattern |
| RGB LED | Red = locked, green = unlocked, blinking red = alarm, alternating red/green = offline | — |

The note `SHT31 125°C` is the upper end of the SHT31 operating range (−40 to 125 °C, per Sensirion), not an alarm rule (confirmed 25 Nov 2026).

## 6.1 Fixed alarm and access rules

Confirmed by the hardware team with the project owner on 25 Nov 2026. These are fixed in firmware; dashboard users cannot change them.

**Access**

1. Tap a valid RFID card.
2. Enter the PIN on the four push buttons (B1 = 1, B2 = 2, B3 = 3, B4 = 4). Today it is 4 digits with the default PIN from the firmware; it becomes 6 digits set by the Master (below).
3. On a correct PIN the solenoid unlocks and the safe is **unlocked**.
4. Closing the door locks the safe again automatically (reed switch). There is no lock button.

Each wrong card and each wrong PIN counts as a failed access; both share one counter, which resets after a correct access.

**Alarms** (buzzer, photos, and an event to the API):

| Condition | Rule | Camera command |
|---|---|---|
| Door forced | The reed switch reports the door open while the safe is locked | `CAPTURE:PINTU` |
| Shock | MPU6050 above 0.35 g while the safe is locked (starting value, tuned on the real safe) | `CAPTURE:GUNCANG` |
| Failed access | The third failed access (wrong card or wrong PIN) | `CAPTURE:AKSES` |

There is no local temperature or humidity alarm; those values are shown on the TFT and sent as telemetry. The server sends a Telegram notification above 45 °C for 2 readings in a row, or above 80 % RH for 1 hour (`device-communication.md` section 9). A single wrong card or PIN does not take a photo. The alarm keeps sounding until a correct card or a correct PIN is entered.

**RGB LED:** red = locked, green = unlocked, blinking red = alarm, alternating red and green = offline.

**Limits and open points**

- The lock state is a software variable. Only the reed switch is physical, so "locked" means the firmware locked the solenoid, not that the bolt was seen in place. A microswitch on the bolt is a possible improvement.
- The PIN is checked on the ESP32, never by the server (decided by the project owner on 25 Nov 2026, below).
- The firmware ships with a default PIN. Change it before real use, and keep the real PIN out of the repository like `secrets.h`.

**Safe PIN set by the Master** (decided 25 Nov 2026; API implemented 1 Dec 2026, ticket JB-006; the web page implemented 1 Dec 2026, ticket JB-011; the firmware side is JB-008):

- The Master sets the safe PIN in the web app. It is **6 digits** from the four buttons (1–4), so 4,096 combinations instead of 256 with 4 digits.
- The server never stores the PIN itself, only a salted SHA-256 verifier, sealed at rest. The ESP32 picks up the change on its next heartbeat (within about 30 s), stores what it needs to check the PIN in NVS, and checks every entry **locally**. The safe still opens with the last synced PIN when Wi-Fi or the server is down.
- The server never answers "open". It only delivers PIN data; the unlock decision stays on the ESP32. This keeps the rules that physical access does not depend on the internet and that the server never commands the safe.
- Until the Master sets a PIN, the ESP32 uses the PIN from its firmware.
- Changing the PIN writes an `account_audit_logs` entry. The web shows whether the safe has applied the new PIN yet.
- A server-checked PIN (the ESP32 asks the server, which replies "open") was proposed by the hardware team and not chosen, for the two reasons above.
- UI decisions for the Safe PIN section are settled in the Device Connection handoff: the Master enters 6 digits (each 1–4) twice, and the PIN is never shown again after saving; the UI reports `Belum ada PIN baru`, `Menunggu brankas`, or `Sudah diterapkan` with the time. The Figma frame and handoff are available at [`settings-device-connection-design-handoff.md`](../design/handoffs/settings-device-connection-design-handoff.md), node `65:1823`. The web page (JB-011, 1 Dec 2026) shows `Menggunakan PIN bawaan firmware` only while the status is `not_set`; while `pending` it shows a neutral line, because the API does not say which PIN the safe uses until it applies the new one.
- Decided by the project owner on 1 Dec 2026 and implemented in the API (ticket JB-006; `device-communication.md` section 4.2, `api-contracts.md` sections 4.2.3 and 8.4, `database.md` section 2.12), replacing the earlier "still to design" list:
  - Changing the PIN asks for the Master's password again, with the same limit as the Device Key actions (5 wrong passwords per 15 minutes; a correct one refunds its attempt).
  - The ESP32 receives a new random 16-byte salt and SHA-256 of the salt bytes followed by the 6 ASCII digits, from `GET /api/v1/device/config` (ESP32 Controller's key only), and checks each entry against it with mbedtls.
  - The server stores only that salt and hash, sealed with `NOTIFICATION_SECRET_KEY` (purpose `safe-pin-verifier`) in the table `safe_pins`; each save bumps the config version and writes `device.safe_pin_set` with only the version. Changing that key means the Master saves the PIN again; the ESP32 keeps its last PIN meanwhile.
  - The migration `20261204000000_add_safe_pin` is applied to the local dev and test databases; the project owner applies it to staging.
  - Honest limit: 4,096 combinations can be tried in moments by whoever holds a verifier (the ESP32's flash, a database dump with the key, or the ESP32 Controller's Device Key). The real controls are no plain-text PIN on the server, delivery only to the ESP32 Controller over TLS, the RFID card before the PIN, and the alarm after the third failed access.

## 7. UX and design system decisions

### Desktop frames currently described in Figma

The primary consolidated design page is `04 Dashboard Desktop`. Supporting pages include `01 Foundations`, `02 Components`, and `03 UI States`.

| Frame/page | Intended content | Implementation status |
|---|---|---|
| `Login / Desktop — 1440` | Email/password sign-in; Remember me; Forgot password; Sign in | Frontend at `/login` connected to the API |
| `Forgot Password / Desktop — 1440` | Name, registered email, verification-code input with `Send verification code` inside the same field, Verify, Back to Sign in | Frontend at `/forgot-password` connected to the API |
| `Dashboard / Desktop — 1440` | Door/security overview, key sensor summaries, recent events, camera evidence where available | Frontend at `/` with real data (JB-019) |
| `Monitoring / Desktop — 1440` | Sensor charts/readings, device health, actuator status | Frontend at `/monitoring` with real data and the 24 h trend (JB-019) |
| `Alerts & Events / Desktop — 1440` | Timestamped event log, source/severity, search/sort/filter | Frontend at `/alerts-events` with server filters, reference search, and cursor pages (JB-020) |
| `Camera & Evidence / Desktop — 1440` | Evidence gallery, timestamp, trigger, upload status, related event | Frontend at `/camera-evidence` with real photos through the API and the Master delete; no upload status per photo (JB-021) |
| `Settings / Profile / Desktop - 1440` | Profile, account security, master/member account list, Add account, Remove member | Frontend at `/settings` connected to the API; handoff: `settings-account-design-handoff.md` |
| `Settings / Notifications / Desktop - 1440` | One Telegram bot/group configuration, Delivery History, and event-to-Telegram routing | Implemented at `/settings/notifications` against the API (`api-contracts.md` section 7): the Master sees the whole page, a Member sees the delivery history only (7 Nov 2026); handoff: `settings-notifications-design-handoff.md`. Loading, empty, and error states are text in the cards, as no Figma frame shows them |
| `Settings / Device Connection / Desktop - 1440` | One page with Registered Devices, Device Components (two cards with Device Status), Device Provisioning (Device Keys), Device Diagnostics (health checks, no sensor values; grid 2–2–1), and Safe PIN; no Wi-Fi/API endpoint settings or test buttons | Figma design and handoff ready on 30 Nov 2026 (`docs/design/handoffs/settings-device-connection-design-handoff.md`, node `65:1823`); registration, status, and Device Key API implemented (JB-002, `api-contracts.md` section 8); heartbeat and diagnostics facts implemented (JB-003); Safe PIN API implemented (JB-006, 1 Dec 2026); the web page implemented (JB-011, 1 Dec 2026; visual check at 1440 done by the owner); firmware integration not implemented |
| `JagaBox Landing / Desktop 1440, Tablet 768, Mobile 390` (page `05 Landing Page`) | Public landing page: hero, about, how it works, features, demo, tech stack, FAQ | Built in `apps/landing` and deployed on Vercel (connected by the owner, 3 Dec 2026); real light and dark screenshots; GitHub links stay disabled until the repository is public; handoff: `landing-page-design-handoff.md` |

Settings uses a horizontal icon navbar with **Profile**, **Notifications**, and **Device Connection** only. Manage accounts stays in Profile; there is no Alert Rules tab because thresholds are fixed for dashboard users.

### Visual language

- Inter typography.
- Muted lavender/plum accents; soft background and card surfaces.
- Borderless surfaces, separated with subtle elevation/shadows rather than visible card strokes.
- No neon/glow style.
- Focus state, web and mobile, both themes (requested by the project owner, 5 Nov 2026): no hard outline. A focused field, the Remember me checkbox, and a selected or focused evidence card show a thin see-through brand line (1px) that blends into a soft, low-opacity brand shadow, not a neon glow. The tokens are `--color-focus-line`, `--color-focus-glow`, and `--shadow-focus` in `apps/web/src/index.css`, and `focusLine` and `shadowFocus` in `apps/mobile/src/lib/colors.ts`. Anything else shows a 1px see-through brand outline on keyboard focus only, so keyboard users still see where they are. Fields with an error keep their red line.
- Color is secondary to textual status labels and meaningful icons.
- Light theme follows the Figma frames. The dark theme in `apps/web/src/index.css` is implemented without a Figma reference; its palette still needs team/designer approval.
- Design tokens currently include canvas `#F7F5F8`, surface `#FFFFFF`, soft surface `#F1EDF5`, brand primary `#887BA6`, deep plum `#51475F`, and muted status colors. These are visual tokens, not alarm thresholds.
- Reusable Figma components include `MetricCard/Minimal`, `EventLogRow`, `EvidenceCard`, `SensorReadingRow`, `DeviceHealthRow`, `SettingsField`, `SettingsPreferenceRow`, `SettingsTopNavItem`, `IntegrationChannelCard`, `ManagedAccountRow`, and `AccountDropdown`. The presence of a Figma component does not imply a corresponding frontend component has been implemented.

## 8. Status interpretation and non-goals

- Use distinct states such as `Normal`, `Warning`, `Critical`, `Offline`, `Stale`, `Unknown`, and `No data` where supported by the backend/device contract. A device is Offline after 90 s without a heartbeat and a reading older than 3 min is Stale; the event and severity catalogue is in `device-communication.md` section 3.1.
- Always show last-updated/measured time where it matters.
- Do not equate solenoid command status with physical lock position unless reliable position feedback exists.
- No editable alarm threshold controls in the dashboard.
- No dashboard remote unlock without explicit project-team approval.
- No fake live stream or fake sensor data in production.

## 9. Decisions still required

### Priority P0 — security/physical behavior

1. ~~Official alarm table~~, ~~button behavior~~, ~~`SHT31 125°C`~~, ~~solenoid feedback~~, and ~~camera trigger~~: confirmed on 25 Nov 2026 (section 6.1). ~~The implementation details of the safe PIN~~: decided and implemented in the API on 1 Dec 2026 (section 6.1, JB-006). Severities and evidence access are decided (`device-communication.md` sections 3.1 and 6).

### Priority P1 — end-to-end implementation

1. Non-account PostgreSQL schema, PostgreSQL version, and backup schedule.
2. ~~ESP32-to-API payload fields and route shape for evidence~~: decided on 30 Nov 2026 and implemented, JB-005 (transport, token format and delivery, and the ESP32-to-ESP32-CAM link are decided on 25 Nov 2026, see [`device-communication.md`](./device-communication.md); the Device Key check and the Device Connection routes are implemented, JB-002; heartbeat and telemetry are decided and implemented, JB-003; events are decided and implemented, JB-004). ~~The Safe PIN sync~~: decided and implemented in the API on 1 Dec 2026 (JB-006). Still open on the device side: the firmware (JB-007, JB-008).
3. ~~Polling, heartbeat, telemetry interval, and stale/offline cutoffs~~: decided on 25 Nov 2026 (`device-communication.md`).
4. Set up the VPS deployment, including the domain, HTTPS, reverse proxy, API process manager, environment variables, Prisma production migrations, SPA route fallback, and production behavior.
5. Account decisions are confirmed in [`authentication.md`](./authentication.md) and [`authorization.md`](./authorization.md). Remaining account items are listed in their open-decisions sections.
6. Telegram: Bot Token storage, the single group configuration, the routing catalogue, message format, delivery status/history, and retries were decided on 7 Nov 2026 and are implemented. Still open: Bot Token rotation (today the Master replaces the token by hand). ~~Add the `alarm.door_forced` category and rename the label "RFID access denied" to "Access denied (3 failed attempts)"~~: done in code (ticket JB-001; `device-communication.md` sections 3.1 and 9).
7. ~~Image storage and retention~~: decided on 25 Nov 2026 (VPS disk, 90 days). ~~File key layout~~: decided on 30 Nov 2026 (JB-005). ~~How the API serves photos to the apps~~: decided on 3 Dec 2026, an authorized proxy route (JB-009).

## 10. Change control

- Update these design documents when an approved project decision changes.
- Move `TBD`/`PROPOSAL` to `CONFIRMED` only after the team explicitly agrees.
- When fixed alarm rules are updated, keep the official team rule table, firmware/backend behavior, event catalogue, and UI labels consistent.
- Never duplicate threshold values across frontend components or invent a threshold from the visual mock.
- Treat API paths in `api-contracts.md` as proposals until they are reviewed against Bun + Elysia implementation.
- When reporting a change, state files changed, checks run/skipped, and unresolved risks.
