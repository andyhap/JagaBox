# SmartSafe Architecture

**Status:** Project-specific design draft. Confirmed facts, proposals, and unresolved decisions are distinguished explicitly. This document describes the product boundary and responsibilities; it does not claim that a prototype or a proposed integration is already implemented.

## 1. Purpose and document relationships

SmartSafe is an IoT safe project for protecting valuables with access control, local alarm behavior, environmental/movement monitoring, event logging, and photo evidence where available.

Use this folder as the project-specific design source:

- `architecture.md` — system boundaries, responsibilities, product/UX scope, and architecture decisions.
- `data-flow.md` — how events and data move between users, the device, the Bun + Elysia API, storage, and notification destinations.
- `database.md` — conceptual data entities and persistence rules; final DB engine/schema are TBD.
- `api-contracts.md` — proposed HTTP API operations and contract requirements; proposed routes are not contracts until agreed and implemented.

Shared instructions remain separate:

- Root `AGENTS.md` defines the shared agent workflow, change discipline, and baseline security.
- `docs/frontend.md` defines general frontend engineering principles.
- `docs/backend.md` defines general backend/API principles.
- Root `CHECKLIST.md` tracks progress, items to verify, and decisions waiting for team approval. It does not replace these design documents.

For implementation, read the shared instructions first, then the relevant project-specific design. If a material design gap remains, do not fill it with an unapproved assumption.

## 1.1 Current repository and implementation status

The repository uses this layout by design:

- Root `src/`, `public/`, `index.html`, and root `package.json`: React + TypeScript + Vite frontend.
- `api/`: Bun + Elysia backend workspace with its own `package.json`.
- Root `bun.lock`: Bun dependency lockfile for the repository/workspaces.
- `docs/`: shared engineering guidance and these project-specific system-design documents.
- `AGENTS.md`: the single shared coding-agent instruction file.

The frontend implements the Dashboard, Monitoring, Alerts & Events, Camera & Evidence, Login, and Forgot Password screens, with light and dark themes. Their data is static, labeled sample data; no screen calls the API yet. Login and Forgot Password validate input locally and state that the backend is not connected. Settings screens are not implemented.

The current API scaffold implements only `GET /` and `GET /health` in `api/src/index.ts`. The remaining API routes, persistence, authentication, notifications, device communication, and evidence storage are not implemented merely because they appear in this design.

Vercel is the preferred hosting candidate at this planning stage. No production deployment, Vercel project configuration, environment variables, database, or device communication path is configured by these documents.

## 2. Product scope

### Confirmed

- Product name: **SmartSafe**.
- The dashboard focuses on **one SmartSafe** rather than a fleet of safes.
- **ESP32** is the main controller; **ESP32-CAM** is a separate camera device.
- RFID and a physical button are the two access methods. Valid RFID access directly triggers the solenoid. The exact button behavior is still TBD.
- Bun + Elysia is the backend/API.
- Frontend: React + TypeScript + Vite single-page application (SPA).
- Alarm thresholds/rules are fixed by the project team for dashboard users. The dashboard must not expose editable threshold controls.
- Settings areas: Profile, Notifications, Device Connection. Account management is part of Profile; there is no separate Manage Accounts tab and no Alert Rules tab.
- Master account can add and remove member accounts. The master account itself must not be removable through the account list. Exact permissions and provisioning remain TBD.
- Telegram and Discord are planned notification destinations. Routing decides where an event is delivered, not whether the fixed alarm rule triggers.
- Remote solenoid unlock from the dashboard is not in scope unless the team explicitly approves it later.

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
  ESP -. "device transport/auth TBD" .-> API[Bun + Elysia API]
  CAM -. "capture/upload path TBD" .-> API
  WEB[React + TypeScript + Vite SPA] -->|HTTP API proposal| API
  API --> DB[(Database TBD)]
  API -. "private image storage TBD" .-> STORE[(Object storage / bucket TBD)]
  API -. "server-side delivery" .-> TG[Telegram]
  API -. "server-side delivery" .-> DC[Discord]
  ESP -. "board-to-board link TBD" .- CAM
```

This is a conceptual diagram, not a final network topology or wiring diagram. It intentionally leaves database selection, device transport/authentication, ESP32-to-ESP32-CAM communication, realtime delivery, and image storage unresolved.

## 4. Responsibilities and trust boundaries

### ESP32 main controller

- Read physical inputs and sensors: RFID reader, button, reed switch, MPU6050, and SHT31.
- Apply the project team's approved access and alarm rules at the agreed authoritative location in firmware/device behavior. The implementation must match the official fixed rules table when it is documented.
- A valid RFID credential directly triggers the solenoid, as confirmed. The button's detailed semantics are TBD.
- Drive the solenoid, buzzer, RGB LED, and TFT according to the approved local behavior.
- Emit telemetry and events only after payload format, transport, identity, authentication, and retry behavior are agreed.
- Physical access safety must not depend on the dashboard successfully rendering or the internet being available. Offline fallback details remain TBD.

### ESP32-CAM

- Capture photos according to a trigger policy that the project team still needs to define.
- Provide image data and upload status through a yet-to-be-agreed communication path.
- Do not assume live video/streaming is available; current UX is a photo evidence gallery.

### Bun + Elysia backend/API

- Own server-side authentication and authorization, account management, data validation, telemetry/event ingestion, query APIs, notification-provider integration, and evidence metadata.
- Persist data only after the database schema is agreed.
- Keep Telegram bot tokens, Discord webhooks, device credentials, and other secrets server-side.
- Return verified connection/delivery status; the frontend must not mark an operation successful until the backend reports a verifiable result.

### Frontend SPA

- Display current state, historical readings, alerts/events, evidence metadata, account settings, notification destinations, and device-connection placeholders using approved API data.
- Never invent live telemetry or present sample Figma values as live device data.
- Represent missing/stale/unverified data distinctly from safe/normal status.
- Do not make authorization decisions solely in the UI; the Bun + Elysia API is the trusted server-side boundary.
- Do not implement remote unlock unless explicitly approved.

### Database and evidence storage

- A database will hold application records, telemetry/event metadata, account records, routing settings, and evidence metadata. Database technology and final schema are TBD.
- Image binaries are expected to live in a dedicated storage system/object bucket if adopted; the database should store a storage key/reference and metadata rather than require binary images to be embedded in normal event rows. Provider, bucket privacy, retention, upload constraints, and signed URL policy are TBD.

## 5. Technology decisions

| Area | Current decision | Status / notes |
|---|---|---|
| Frontend | React + TypeScript + Vite SPA at repository root | CONFIRMED technology choice; screens listed in section 1.1 build locally with sample data |
| Backend | Bun + Elysia API in `api/` | CONFIRMED technology choice; only local `GET /` and `GET /health` smoke-test routes are implemented |
| Main controller | ESP32 | CONFIRMED |
| Camera board | ESP32-CAM, separate device | CONFIRMED |
| Database engine | Not selected | TBD; do not add migrations based only on a guess |
| Device-to-server transport | Not selected | TBD; HTTP(S)/REST may be evaluated but is not final |
| ESP32-to-CAM transport | Not selected | TBD |
| Live updates | Polling/SSE/WebSocket not selected | TBD |
| Hosting / deployment | Vercel is the preferred candidate for the static frontend and Elysia API | Preferred, not deployed; configure and verify each Vercel project, workspace installs, runtime, environment variables, the SPA route fallback to `index.html`, and production behavior before release |
| Evidence storage | Private object storage/bucket is a candidate | TBD |
| Email service for password recovery | Not selected | TBD |

The initial Vite SPA decision avoids introducing a separate Next.js runtime without an established need. It does not guarantee low memory usage by itself; charting libraries, polling frequency, bundle size, and retained data still need to be controlled.

The repository intentionally keeps React + Vite at the root and declares `api/` as a Bun workspace. This is a deliberate layout choice; frontend dependencies/scripts remain in the root `package.json`, while backend dependencies/scripts are declared in `api/package.json`. Bun's workspace support allows a repository to manage multiple packages from a root lockfile.

Vercel is a viable deployment candidate for both Vite static assets and Elysia. The API's production entrypoint/configuration must be validated against Vercel's Elysia integration before deployment; local `bun run dev` with `.listen(3000)` is the development path, not proof of a production deployment.

References:
- Bun Workspaces: https://bun.com/docs/pm/workspaces
- Vercel Elysia guide: https://vercel.com/kb/guide/ship-a-elysia-app-on-vercel
- Elysia Vercel integration: https://elysiajs.com/integrations/vercel

## 6. Hardware and sensor catalog

The following are read from the team's notes. Pin mapping, electrical requirements, protocols, timing, and final alarm mapping are not specified here.

| Component | Intended role | Open detail |
|---|---|---|
| RFID reader and tag/card | Access identity; a valid credential triggers the solenoid | Reader model, enrollment, invalid-card behavior |
| Button | Second access method | Exact behavior/conditions |
| MPU6050 | Movement/shock sensing | Approved classification algorithm/rules, units, sampling/filtering |
| Reed switch | Door open/closed detection | Electrical state mapping and installation |
| SHT31 | Temperature and humidity | Sampling interval and confirmed threshold table |
| ESP32-CAM | Capture event-related photos | Trigger, board-to-board/network path, upload/storage |
| TFT | Local status/alert display | Screen layout and final content |
| Solenoid | Physical locking mechanism | Driver/power, fail-safe behavior, physical position feedback |
| Buzzer | Local audio alarm | Approved patterns and triggers |
| RGB LED | Local state indication | Approved color-to-state mapping |

The note `SHT31 125°C` is ambiguous. Do not use it as an alarm threshold until the project team confirms whether it is a sensor-range note, simulation value, or an actual rule.

## 7. UX and design system decisions

### Desktop frames currently described in Figma

The primary consolidated design page is `04 Dashboard Desktop`. Supporting pages include `01 Foundations`, `02 Components`, and `03 UI States`.

| Frame/page | Intended content | Implementation status |
|---|---|---|
| `Login / Desktop — 1440` | Email/password sign-in; Remember me; Forgot password; Sign in | Frontend UI at `/login`, no backend connection; Bun + Elysia authentication TBD |
| `Forgot Password / Desktop — 1440` | Name, registered email, verification-code input with `Send verification code` inside the same field, Verify, Back to Sign in | Frontend UI at `/forgot-password`, no backend connection; email/OTP and the post-verification new-password step TBD |
| `Dashboard / Desktop — 1440` | Door/security overview, key sensor summaries, recent events, camera evidence where available | Frontend UI at `/`; sample metrics are not live data |
| `Monitoring / Desktop — 1440` | Sensor charts/readings, device health, actuator status | Frontend UI at `/monitoring`; sample chart/readings are illustrative |
| `Alerts & Events / Desktop — 1440` | Timestamped event log, source/severity, search/sort/filter | Frontend UI at `/alerts-events`; search, filters, and pagination work on sample rows; backend TBD |
| `Camera & Evidence / Desktop — 1440` | Evidence gallery, timestamp, trigger, upload status, related event | Frontend UI at `/camera-evidence`; thumbnails are illustrative until real camera uploads exist |
| `Settings / Profile / Desktop - 1440` | Profile, account security, master/member account list, Add account, Remove member | Figma design only, under revision; Bun + Elysia account lifecycle TBD |
| `Settings / Notifications / Desktop - 1440` | Telegram/Discord setup and event-to-channel routing | Figma design only, under revision; server integration and delivery status TBD |
| `Settings / Device Connection / Desktop - 1440` | ESP32/ESP32-CAM status, registration/setup, endpoint/heartbeat placeholder | Figma design only, under revision; transport and enrollment TBD |

Settings uses a horizontal icon navbar with **Profile**, **Notifications**, and **Device Connection** only. Manage accounts stays in Profile; there is no Alert Rules tab because thresholds are fixed for dashboard users.

### Visual language

- Inter typography.
- Muted lavender/plum accents; soft background and card surfaces.
- Borderless surfaces, separated with subtle elevation/shadows rather than visible card strokes.
- No neon/glow style.
- Color is secondary to textual status labels and meaningful icons.
- Light theme follows the Figma frames. The dark theme in `src/index.css` is implemented without a Figma reference; its palette still needs team/designer approval.
- Design tokens currently include canvas `#F7F5F8`, surface `#FFFFFF`, soft surface `#F1EDF5`, brand primary `#887BA6`, deep plum `#51475F`, and muted status colors. These are visual tokens, not alarm thresholds.
- Reusable Figma components include `MetricCard/Minimal`, `EventLogRow`, `EvidenceCard`, `SensorReadingRow`, `DeviceHealthRow`, `SettingsField`, `SettingsPreferenceRow`, `SettingsTopNavItem`, `IntegrationChannelCard`, `ManagedAccountRow`, and `AccountDropdown`. The presence of a Figma component does not imply a corresponding frontend component has been implemented.

## 8. Status interpretation and non-goals

- Use distinct states such as `Normal`, `Warning`, `Critical`, `Offline`, `Stale`, `Unknown`, and `No data` where supported by the backend/device contract. Exact event/severity catalogue and stale/offline cutoffs are TBD.
- Always show last-updated/measured time where it matters.
- Do not equate solenoid command status with physical lock position unless reliable position feedback exists.
- No editable alarm threshold controls in the dashboard.
- No dashboard remote unlock without explicit project-team approval.
- No fake live stream or fake sensor data in production.

## 9. Decisions still required

### Priority P0 — security/physical behavior

1. Transcribe the team's official fixed alarm table: sensor/input, condition/operator, value/unit, duration/filter, severity, local output/actuator action, notification event, and reset/recovery behavior.
2. Define the physical button behavior.
3. Clarify the note `SHT31 125°C`.
4. Decide whether the solenoid has feedback proving the actual lock state.
5. Define the camera trigger policy and evidence-access requirements.
6. Define the post-OTP screen/process where the user sets a new password.

### Priority P1 — end-to-end implementation

1. Database engine/schema and migrations.
2. ESP32-to-Bun + Elysia API and ESP32-to-ESP32-CAM transport and authentication.
3. Polling/SSE/WebSocket choice, sampling interval, heartbeat cadence, and stale/offline cutoffs.
4. Validate the Vercel deployment arrangement, including monorepo root directory, Bun workspace installation, Elysia entrypoint/runtime, environment variables, SPA route fallback, and production behavior.
5. Master/member permissions, account invitation/credential provisioning, and whether member removal means deactivation or hard deletion.
6. Telegram/Discord credentials, event routing catalogue, message format, retries, and delivery status.
7. Email provider and recovery-code lifetime, attempt limit, resend cooldown, and rate limiting.
8. Image storage provider, object key structure, size limits, retention, private access, and signed URLs.

## 10. Change control

- Update these design documents when an approved project decision changes.
- Move `TBD`/`PROPOSAL` to `CONFIRMED` only after the team explicitly agrees.
- When fixed alarm rules are updated, keep the official team rule table, firmware/backend behavior, event catalogue, and UI labels consistent.
- Never duplicate threshold values across frontend components or invent a threshold from the visual mock.
- Treat API paths in `api-contracts.md` as proposals until they are reviewed against Bun + Elysia implementation.
- When reporting a change, state files changed, checks run/skipped, and unresolved risks.
