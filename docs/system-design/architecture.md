# Architecture

JagaBox (SmartSafe) is an IoT safe for protecting valuables: access control with an RFID card and a PIN, local alarms, environment and movement monitoring, an event log, and alarm photos. This document describes the system boundary, the responsibility of each part, the technology, the hardware, and the fixed alarm and access rules.

## 1. Documents in this folder

- `architecture.md`: system boundaries, responsibilities, technology, hardware, and the fixed alarm and access rules.
- `data-flow.md`: how data moves between users, the device, the API, storage, Telegram, and email.
- `database.md`: the PostgreSQL schema and persistence rules.
- `authentication.md`: hybrid web and mobile authentication, sessions, and password policies.
- `authorization.md`: Master and Member roles, the account lifecycle, and permission rules.
- `api-contracts.md`: the HTTP API routes and their request and response rules.
- `device-communication.md`: how the ESP32 Controller and the ESP32-CAM talk to the API and to each other.
- `deployment.md`: how JagaBox is packaged and run on a server.
- `security-review.md`: the security controls and the deployer checklist.

General engineering guidance is separate: `docs/frontend.md`, `docs/backend.md`, and the root `AGENTS.md` for coding agents.

## 1.1 Repository layout

- `apps/web/`: React + TypeScript + Vite single-page app (the dashboard).
- `apps/api/`: Bun + Elysia API with Prisma.
- `apps/mobile/`: Expo (React Native) app with Expo Router.
- `apps/landing/`: static public landing page (React + TypeScript + Vite), hosted separately from the dashboard.
- `firmware/`: Arduino sketches for the ESP32 Controller (`esp32/`) and the ESP32-CAM (`esp32-cam/`).
- `deploy/`: container deployment files and the runbook.
- `docs/`: engineering guidance and these design documents.
- Root `bun.lock`: one lockfile for all Bun workspaces.

## 2. Product scope

- One installation serves **one SmartSafe**, not a fleet of safes.
- The **ESP32** is the main controller; the **ESP32-CAM** is a separate camera board.
- Access needs either a valid RFID card or the PIN on four push buttons; either one alone opens the safe (section 6.1).
- Alarm thresholds and rules are fixed. The dashboard has no controls to edit them.
- Settings has three areas: Profile (with account management), Notifications, and Device Connection.
- Exactly one Master account per installation. The Master adds and removes Member accounts; Members are read-only ([`authorization.md`](./authorization.md)).
- Telegram is the only notification channel: one bot sends to one group. Routing decides whether an event is delivered, not whether an alarm triggers.
- Neither the web nor the mobile app opens the safe. It opens only at the safe itself.

## 3. High-level architecture

```mermaid
flowchart LR
  subgraph Device[SmartSafe device]
    RFID[RFID reader]
    BTN[Push buttons]
    REED[Reed switch]
    MPU[MPU6050]
    SHT[SHT31]
    ESP[ESP32 main controller]
    CAM[ESP32-CAM]
    SOL[Solenoid]
    BUZ[Buzzer]
    LED[Status LED]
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
  WEB[React + Vite SPA] -->|HTTPS, cookie session| API
  MOBILE[Expo app] -->|HTTPS, Bearer token| API
  API --> DB[(PostgreSQL)]
  API -. "private photo storage" .-> STORE[(EVIDENCE_DIR volume)]
  API -. "server-side delivery to one group" .-> TG[Telegram]
  ESP -. "UART: CAPTURE:PINTU / GUNCANG / AKSES" .- CAM
```

A conceptual diagram, not a network topology or wiring diagram. The transport, the UART link, polling, and photo storage are described in `device-communication.md`.

## 4. Responsibilities and trust boundaries

### ESP32 main controller

- Reads the RFID reader, push buttons, reed switch, MPU6050, and SHT31.
- Applies the fixed access and alarm rules in section 6.1 on the device itself.
- Drives the solenoid, buzzer, status LED, and TFT.
- Sends heartbeats (30 s), telemetry (60 s), and events over HTTPS with its device token, and keeps about 50 unsent events in flash while offline (`device-communication.md` sections 3 and 5).
- Physical access never depends on the internet or the dashboard. Access, alarm, buzzer, and display keep working when Wi-Fi or the server is down.

### ESP32-CAM

- Takes 2–3 VGA JPEG photos only when the ESP32 sends `CAPTURE:PINTU`, `CAPTURE:GUNCANG`, or `CAPTURE:AKSES` over UART, and answers `OK` or `ERR`.
- Uploads the photos to the API itself over HTTPS with its own device token, and sends heartbeats like the ESP32 (`device-communication.md` section 6).
- There is no live video; the apps show a photo gallery.

### Bun + Elysia API

- Owns authentication, authorization, account management, input validation, device ingestion, the read routes, Telegram delivery, and evidence storage.
- Keeps the Telegram Bot Token, Device Key hashes, and other secrets on the server.
- Reports verified connection and delivery status. The apps never mark an operation successful until the API confirms it.

### Web and mobile apps

- Show the current state, history, events, photos, account settings, notification settings, and device connection from API data.
- Never invent live data, and show missing, Stale, and Offline data distinctly from a normal state.
- Hide controls a role cannot use, as a convenience only; the API enforces every permission.
- The web app is available in English and Indonesian. The typed dictionary is in `apps/web/src/lib/i18n/` (`en.ts` is the key source, `id.ts` has the same keys) and is read with `useT()`. The first visit follows the browser language, and the choice is kept in `localStorage` (`smartsafe-language`). Known API error codes are translated in `lib/api/localize.ts`. Dates are shown in WIB. Telegram messages and API texts stay in English.

### Public landing page

- A separate static app in `apps/landing/`, in the same Bun workspace, hosted separately (for example on Vercel) so it stays online when the server is down.
- Branding only: it calls no API, sets no cookie, has no form or login, and never links to the dashboard. It depends on neither `apps/web` nor `apps/api`; the logo and screenshots are copied into it.
- Light and dark themes, English and Indonesian copy, and static screenshots. Copy lives in `apps/landing/src/content.ts`; the GitHub link is set in `apps/landing/src/config.ts`.

### Database and evidence storage

- PostgreSQL, accessed through Prisma, holds accounts, sessions, notification settings, the device registry, telemetry (90 days), events (365 days), and photo metadata (90 days) ([`database.md`](./database.md)).
- Photo files live in a private directory or volume under `EVIDENCE_DIR`, named `<yyyy>/<mm>/<uuid>.jpg` by the server and deleted 90 days after they are received. The reverse proxy never serves them; the apps get them through an authorized API route (`api-contracts.md` sections 3 and 9, `deployment.md` section 5).

## 5. Technology

| Area | Choice |
|---|---|
| Web frontend | React + TypeScript + Vite SPA in `apps/web/` |
| Mobile frontend | Expo (React Native) with Expo Router in `apps/mobile/`, native UI, not a WebView. The session token is kept in `expo-secure-store` |
| Backend | Bun + Elysia API in `apps/api/` |
| Database | PostgreSQL, with Prisma for the schema and migrations (`apps/api/prisma/`) |
| Main controller | ESP32 DevKit |
| Camera board | ESP32-CAM, a separate board |
| Device to server | HTTPS `POST` over normal Wi-Fi, with a per-board token flashed into the Arduino firmware ([`device-communication.md`](./device-communication.md)) |
| ESP32 to camera | UART text commands (`CAPTURE:...`, answered `OK`/`ERR`); the camera uploads photos itself |
| Live updates | Polling every 15 s on pages with live data; readings older than 3 min are Stale |
| Hosting | One server for the web, API, and PostgreSQL in containers; one domain with the web at `/` and the API at `/api` behind a reverse proxy ([`deployment.md`](./deployment.md)) |
| Recovery email | Resend, called through its HTTP API from the backend, from the `EMAIL_FROM` address |

The repository is a monorepo: `apps/web/`, `apps/api/`, `apps/mobile/`, and `apps/landing/` are Bun workspaces with one root `bun.lock`. Each app declares its own dependencies and scripts, and the root `package.json` holds the workspace list, shared ESLint tooling, and shortcut scripts.

A server runs only the web and the API, as two images from GHCR (`apps/api/Containerfile`, `apps/web/Containerfile`). The web image serves the SPA and proxies `/api` to the API, so the browser sees one origin. The mobile app is built with EAS and calls the same API over HTTPS. The API connects with `DATABASE_URL` as a restricted application role, and migrations use `MIGRATION_DATABASE_URL` as a separate migration role. PostgreSQL's port is never open to the public internet.

## 5.1 Accounts and authentication

| Area | Rule |
|---|---|
| Web authentication | HTTPS + a server-managed session in an `HttpOnly` cookie |
| Mobile authentication | HTTPS + `Authorization: Bearer <opaque-session-token>` |
| Session authority | Server-side session records in PostgreSQL, shared by web and mobile |
| Token storage on mobile | Platform secure storage (Android Keystore / iOS Keychain), never AsyncStorage |
| Master accounts | Exactly one per installation, created with a one-time CLI command |
| Members | Created by the Master with a temporary password (shown once, expires after 24 hours), changed at first sign-in; read-only |
| Member removal | Soft delete; the sole Master cannot be removed |
| Email | Unique among active accounts; read-only, because there is no verification flow |
| Sessions | 7 days, or 30 days with Remember me; no idle timeout; several at once; not rotated |

Bearer tokens are opaque random values, not JWTs. Cookie and Bearer are two transports for the same session. Details are in [`authentication.md`](./authentication.md) and [`authorization.md`](./authorization.md).

## 6. Hardware

| Component | Role | Notes |
|---|---|---|
| RFID reader and cards | One way to open: a valid card | Valid card UIDs are set in the firmware's `secrets.h` |
| Four push buttons (B1–B4) | The other way to open: the 6-digit PIN, no card needed | Debounce matters: missed presses look like wrong digits |
| MPU6050 | Shock sensing: alarm above 0.35 g | Starting value, to tune on the real safe |
| Reed switch | Door open or closed; closing the door locks the safe | The only physical lock-related sensor |
| SHT31 | Temperature and humidity, shown on the TFT and sent every 60 s | No local alarm; the server checks the limits (`device-communication.md` section 9) |
| ESP32-CAM | 2–3 VGA JPEG photos per alarm, uploaded one per request | 300 KB photo limit, a starting value |
| TFT | Local status display, including temperature and humidity | |
| Solenoid | Physical lock | The lock state is a software variable |
| Buzzer | Sounds on the three alarm conditions until a correct card or PIN | |
| Status LED | Off while the safe is locked | Other patterns follow the firmware |

`SHT31 125°C` in the hardware notes is the upper end of the sensor's operating range (−40 to 125 °C, per Sensirion), not an alarm rule.

## 6.1 Fixed alarm and access rules

These rules are fixed in the firmware; dashboard users cannot change them.

**Access**

The safe opens in either of two ways; each works on its own:

- **RFID:** tap a valid card.
- **PIN:** enter the 6-digit PIN on the four push buttons (B1 = 1, B2 = 2, B3 = 3, B4 = 4): the firmware's default PIN, or the PIN the Master set (below). No card is needed.

On a valid card or a correct PIN the solenoid unlocks and the safe is **unlocked**. Closing the door locks the safe again automatically (reed switch). There is no lock button.

Each wrong card and each wrong PIN counts as a failed access; both share one counter, which resets after a correct access.

**Alarms** (buzzer, photos, and an event to the API):

| Condition | Rule | Camera command |
|---|---|---|
| Door forced | The reed switch reports the door open while the safe is locked | `CAPTURE:PINTU` |
| Shock | MPU6050 above 0.35 g while the safe is locked (starting value) | `CAPTURE:GUNCANG` |
| Failed access | The third failed access (wrong card or wrong PIN) | `CAPTURE:AKSES` |

There is no local temperature or humidity alarm; those values are shown on the TFT and sent as telemetry. The server sends a Telegram notification above 45 °C for 2 readings in a row, or above 80 % RH for 1 hour (`device-communication.md` section 9). A single wrong card or PIN does not take a photo. The alarm keeps sounding until a correct card or a correct PIN is entered.

**Status LED:** off while the safe is locked. Other patterns follow the firmware.

**Limits**

- The lock state is a software variable. Only the reed switch is physical, so "locked" means the firmware locked the solenoid, not that the bolt was seen in place. A microswitch on the bolt would close that gap.
- The PIN is checked on the ESP32, never by the server.
- The firmware ships with a default PIN. Change it before real use, and keep real PINs and card UIDs out of the repository, in `secrets.h`.

**Safe PIN set by the Master**

- The Master sets the safe PIN in the web or mobile app. It is **6 digits** from the four buttons (1–4), so 4,096 combinations.
- The server never stores the PIN itself, only a salted SHA-256 verifier, sealed at rest. The ESP32 picks up the change on its next heartbeat (within about 30 s), stores the verifier in NVS, and checks every entry **locally**. The safe still opens with the last synced PIN when Wi-Fi or the server is down.
- The server never answers "open". It only delivers PIN data; the unlock decision stays on the ESP32, so physical access does not depend on the internet and the server never commands the safe.
- Until the Master sets a PIN, or after the Master resets it, the ESP32 uses the PIN from its firmware.
- Saving the PIN asks for the Master's password again, with the same limit as the Device Key actions (5 wrong passwords per 15 minutes). Each save writes `device.safe_pin_set` with only the version, and the page shows whether the safe has applied it.
- The verifier is a new random 16-byte salt and SHA-256 of the salt bytes followed by the 6 ASCII digits, delivered by `GET /api/v1/device/config` to the ESP32 Controller's key only and checked with mbedtls. The server keeps it in `safe_pins`, sealed with `NOTIFICATION_SECRET_KEY` (purpose `safe-pin-verifier`); after that key changes, the Master saves the PIN again and the ESP32 keeps its last PIN meanwhile. Details: `device-communication.md` section 4.2, `api-contracts.md` sections 4.2.3 and 8.4, `database.md` section 2.12.
- Limit: 4,096 combinations can be tried in moments by whoever holds a verifier (the ESP32's flash, a database dump with the key, or the ESP32 Controller's Device Key). The real controls are no plain-text PIN on the server, delivery only to the ESP32 Controller over TLS, and the alarm after the third failed access, with photos and a Telegram message. Because the PIN opens the safe without a card, the alarm is what stops someone guessing it at the safe: the third wrong try is reported at once.

## 7. UI design

The Figma file's main page is `04 Dashboard Desktop`, with `01 Foundations`, `02 Components`, and `03 UI States` as supporting pages.

| Figma frame | Content | Web route |
|---|---|---|
| `Login / Desktop — 1440` | Email and password sign-in, Remember me, Forgot password | `/login` |
| `Forgot Password / Desktop — 1440` | Name, email, and a verification code field with `Send verification code` inside it | `/forgot-password` |
| `Dashboard / Desktop — 1440` | Door and security overview, key readings, recent events, latest photos | `/` |
| `Monitoring / Desktop — 1440` | Readings, the 24-hour trend, device health | `/monitoring` |
| `Alerts & Events / Desktop — 1440` | Event log with severity and source, search, filters, numbered pages | `/alerts-events` |
| `Camera & Evidence / Desktop — 1440` | Photo gallery with trigger, time, and related event; the Master can delete | `/camera-evidence` |
| `Settings / Profile / Desktop - 1440` | Profile, account security, account list, Add account, Remove member | `/settings` |
| `Settings / Notifications / Desktop - 1440` | Telegram bot and group, delivery history, routing; a Member sees the history only | `/settings/notifications` |
| `Settings / Device Connection / Desktop - 1440` (node `65:1823`) | Registered Devices, Device Components, Device Provisioning, Device Diagnostics, Safe PIN | `/settings/device-connection` |
| `JagaBox Landing / Desktop 1440, Tablet 768, Mobile 390` (page `05 Landing Page`) | Hero, about, how it works, features, demo, tech stack, FAQ | `apps/landing` |

Settings uses a horizontal icon navbar with **Profile**, **Notifications**, and **Device Connection** only. Manage accounts stays in Profile; there is no Alert Rules tab because thresholds are fixed.

### Visual language

- Inter typography.
- Muted lavender and plum accents on soft background and card surfaces.
- Borderless surfaces, separated by subtle shadows rather than visible strokes. No neon or glow.
- Focus: no hard outline. A focused field, the Remember me checkbox, and a selected or focused evidence card show a thin see-through brand line (1px) that blends into a soft, low-opacity brand shadow. The tokens are `--color-focus-line`, `--color-focus-glow`, and `--shadow-focus` in `apps/web/src/index.css`, and `focusLine` and `shadowFocus` in `apps/mobile/src/lib/colors.ts`. Anything else shows a 1px see-through brand outline on keyboard focus only. Fields with an error keep their red line.
- Status is told by text labels and icons first, color second.
- The light theme follows the Figma frames. The dark theme in `apps/web/src/index.css` has no Figma reference.
- Main tokens: canvas `#F7F5F8`, surface `#FFFFFF`, soft surface `#F1EDF5`, brand primary `#887BA6`, deep plum `#51475F`, and muted status colors. These are visual tokens, not alarm thresholds.

## 8. Status display and non-goals

- Use distinct states such as `Normal`, `Warning`, `Critical`, `Offline`, `Stale`, `Unknown`, and `No data`. A device is Offline after 90 s without a heartbeat, and a reading older than 3 min is Stale; the event and severity catalogue is in `device-communication.md` section 3.1.
- Show the last-updated or measured time where it matters.
- Do not equate the solenoid's software state with the physical bolt position.
- No editable alarm thresholds in the apps.
- No remote unlock from the apps.
- No fake live stream or sample sensor data presented as real.

## 9. Keeping the documents consistent

- Update these documents together with any change to the behavior they describe.
- When a fixed alarm rule changes, keep the firmware, the API's event catalogue, the UI labels, and section 6.1 consistent.
- Keep each threshold in one place in code. Never copy a threshold into a UI component or take one from a visual mock.
