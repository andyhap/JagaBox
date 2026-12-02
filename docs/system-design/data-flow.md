# SmartSafe Data Flow

**Status:** Describes confirmed conceptual flows and marks unresolved links as TBD. The device flows follow the decisions of 25 Nov 2026 in `device-communication.md`; the evidence upload was decided on 30 Nov 2026. Device registration, Device Keys, and the device token check are implemented in the API (ticket JB-002, 30 Nov 2026). Heartbeat, telemetry, and the Offline notifications are implemented (ticket JB-003, 30 Nov 2026), and so are device events, their notifications, and the temperature and humidity notifications (ticket JB-004, 30 Nov 2026), the evidence photo upload, storage, Telegram photos, and the failed-upload check (ticket JB-005, 1 Dec 2026), and the API side of the Safe PIN sync (ticket JB-006, 1 Dec 2026). The Settings / Device Connection web page is implemented (ticket JB-011, 1 Dec 2026). The dashboard read routes, including the photo file route, are implemented in the API (ticket JB-018, 3 Dec 2026); the screens that use them are JB-019 to JB-022. Bun + Elysia, PostgreSQL with Prisma, and hybrid Web/Mobile authentication are confirmed. This is not a wiring diagram or a final payload specification. The web, API, and PostgreSQL will be hosted on one VPS, but deployment has not been configured.

See [`architecture.md`](./architecture.md) for component responsibilities and [`api-contracts.md`](./api-contracts.md) for proposed API operations. Shared engineering/security rules are in [`../frontend.md`](../frontend.md) and [`../backend.md`](../backend.md); repository-wide agent workflow is defined by root `AGENTS.md`.

## 1. System flow overview

```mermaid
flowchart TD
  INPUT[RFID / button / physical sensors] --> ESP[ESP32 main controller]
  ESP --> LOCAL[Local outputs: solenoid, buzzer, RGB LED, TFT]
  ESP -. "HTTPS POST + device token" .-> ELYSIA[Bun + Elysia API]
  CAM[ESP32-CAM] -. "HTTPS POST photos; triggered by UART CAPTURE" .-> ELYSIA
  ELYSIA --> DB[(PostgreSQL)]
  ELYSIA -. "evidence files" .-> OBJ[(Private VPS volume)]
  WEB[React + TypeScript + Vite dashboard] -->|HTTPS + HttpOnly Cookie session| ELYSIA
  MOBILE[Expo (React Native) app] -->|HTTPS + Bearer opaque session token| ELYSIA
  ELYSIA -->|server-side delivery to one configured group| TG[Telegram]
  ELYSIA -->|HTTPS API, server-side| EMAIL[Resend]
  EMAIL -. "recovery code" .-> USER[User inbox]
```

## 2. Physical access flow

### 2.1 RFID access — confirmed behavior

```mermaid
sequenceDiagram
  participant U as User
  participant R as RFID reader
  participant E as ESP32
  participant S as Solenoid
  participant B as Buzzer/LED/TFT
  participant API as Bun + Elysia API (event ingestion)
  U->>R: Present card/tag
  R->>E: Credential identifier
  E->>E: Validate against approved access rules
  alt Credential valid
    E->>S: Trigger unlock/opening behavior
    Note over E,S: Valid card, then the correct PIN, unlocks the solenoid
  else Credential invalid
    E->>B: Behavior defined by official team rules
    Note over E,B: Third failed access (card or PIN) raises the alarm
  end
  opt If logging/transport is implemented
    E-->>API: Access event (POST /api/v1/device/events, JB-004)
  end
```

Confirmed on 25 Nov 2026: a valid card is followed by a PIN on the push buttons (4 digits in the firmware today, 6 digits set by the Master) before the solenoid unlocks, and the third failed access (wrong card or wrong PIN) raises an alarm. See `architecture.md` section 6.1 for the full rules and `device-communication.md` for reporting to the API. Card enrollment and audit retention remain TBD.

### 2.2 Physical button access

Confirmed on 25 Nov 2026: the four push buttons are a PIN keypad (B1–B4 = digits 1–4) used after a valid card. They do not unlock the safe on their own, and there is no lock button: closing the door locks the safe. See `architecture.md` section 6.1.

### 2.3 No unlock from the app

Neither the web dashboard nor the mobile app opens the safe. The project owner removed opening from the mobile app on 5 Nov 2026, after it had been approved earlier that day, so the safe is opened only at the safe itself (sections 2.1 and 2.2). Any future proposal needs explicit approval for role permissions, confirmation UX, authentication, command authorization, physical feedback, failure behavior, and audit records.

## 3. Sensor telemetry flow

```mermaid
sequenceDiagram
  participant S as Sensors (SHT31, MPU6050, reed switch)
  participant E as ESP32
  participant API as Bun + Elysia API
  participant DB as PostgreSQL
  participant UI as Dashboard SPA
  S->>E: Sensor readings/state change
  E->>E: Apply approved local fixed rules
  E-->>API: Telemetry (60 s, JB-003) / event (JB-004), HTTPS + device token
  API->>API: Check body (JSON, 2 KB, schema), then authenticate device
  API->>DB: Persist reading (telemetry_readings) / event (device_events)
  UI->>API: Request latest reading/history
  API-->>UI: Valid data + measured/occurred timestamp
  UI->>UI: Render state and data freshness honestly
```

- Sensors currently identified: SHT31 (temperature/humidity), MPU6050 (movement/shock), reed switch (door state).
- Telemetry is sent every 60 s by the ESP32 Controller to `POST /api/v1/device/telemetry` (temperature in °C and humidity in % RH, each `null` without a valid SHT31 reading, door `open`/`closed`, software lock `locked`/`unlocked`, optional NTP `occurred_at`) and kept 90 days; heartbeats every 30 s from both boards to `POST /api/v1/device/heartbeat` (`api-contracts.md` sections 4.1 and 4.2, JB-003). Events carry an `event_id` for deduplication; telemetry does not (`device-communication.md` section 3). Events go to `POST /api/v1/device/events` (`api-contracts.md` section 4.2.1, JB-004). Still TBD: sensor calibration. The dashboard read routes are implemented (JB-018).
- The dashboard must distinguish current, stale, unknown, offline, and missing data: a reading older than 3 min is Stale and a device is Offline after 90 s without a heartbeat. Absence of data must not be represented as normal/safe. The API sends `null` for a missing SHT31 value rather than a placeholder number.
- Going Offline and coming back are server-side `device.connectivity` notifications, one per board and transition, each also stored as a `device.offline` or `device.online` event (`device-communication.md` section 5).
- Each telemetry reading feeds the server's temperature and humidity checks (above 45 °C for 2 readings, above 80 % RH for 1 hour), which store an event and queue one `environment.threshold` message per crossing (`device-communication.md` section 9, JB-004).
- The alarm and access rules are fixed for dashboard users and are in `architecture.md` section 6.1. The note `SHT31 125°C` is the sensor's operating range, not an alarm rule.

## 4. Event-to-alert and notification routing

The flow separates **event/rule detection** from **notification destination**:

1. Device/authoritative logic detects a condition using the group's approved fixed rules.
2. The system emits or records a canonical event with its event code, timestamp, source, and severity if applicable.
3. The Elysia backend applies configured notification routing for that event category.
4. The Elysia backend sends to the one configured Telegram group server-side, records the verifiable delivery/test result, and exposes safe status metadata/history to the dashboard.
5. The UI shows failure/unknown when delivery could not be verified; it must not claim that an alert was delivered merely because a channel is configured.

Settings/Notifications has one global Telegram delivery enablement control and an On/Off route per event category. These controls do **not** change thresholds, alarm triggers, solenoid behavior, buzzer behavior, or other fixed physical rules.

The Telegram Bot Token is a secret. Keep the full value server-side; the browser may show only a masked indicator and connection/delivery status. Decided on 7 Nov 2026 and implemented: the routable categories (six, plus `alarm.door_forced` added on 25 Nov 2026, seven in all), plain English message templates, the queue with retries, best-effort delivery, the meaning of Sent, Delivered, and Failed, and 90-day history retention (`api-contracts.md` section 7, `database.md` sections 2.8 to 2.10). The mapping from device events to categories is decided (`device-communication.md` section 3.1) and, since ticket JB-004 (30 Nov 2026), device events reach the queue: a new event with a mapped category queues its message in the same transaction as its `device_events` row; a repeated `event_id` queues nothing, and `access.denied` never notifies alone. The server's own events, `device.connectivity` (JB-003), `environment.threshold` (JB-004), and `camera.upload_failed` (JB-005), are stored as rows and queued the same way. Since JB-005 alarm photos are queued as photo deliveries under the category of their alarm and sent with `sendPhoto` (section 5). Step 4 therefore runs for test messages, device events, these server events, and alarm photos.

## 5. Camera and evidence flow

```mermaid
sequenceDiagram
  participant E as ESP32 controller
  participant C as ESP32-CAM
  participant API as Bun + Elysia API
  participant OBJ as EVIDENCE_DIR (private VPS volume)
  participant DB as PostgreSQL
  participant TG as Telegram
  E->>API: POST /device/events alarm.door_forced / alarm.shock / alarm.access_failed
  API->>DB: Store the alarm with a photo due time (+60 s), link photos already waiting
  E-->>C: UART CAPTURE:PINTU / GUNCANG / AKSES
  C->>C: Capture 2–3 JPEG photos
  loop one request per photo
    C->>API: POST /device/evidence (raw JPEG, X-Alarm-Reason, X-Capture-Id, X-Photo-Sequence)
    API->>API: Check headers, device key, type, size, JPEG structure, quota, free space
    API->>OBJ: Write <yyyy>/<mm>/<uuid>.jpg
    API->>DB: Store the photo row, link it to the latest matching alarm within 60 s, queue the photo
    API-->>C: 204
  end
  API->>TG: sendPhoto with caption (send queue)
  Note over API,DB: Every 15 s: an alarm 60 s old with no photo raises camera.upload_failed (only if the camera has an active key)
```

Confirmed on 25 Nov 2026: photos are taken only on an alarm; the ESP32 tells the camera over UART (`CAPTURE:PINTU`, `CAPTURE:GUNCANG`, `CAPTURE:AKSES`); the camera takes 2–3 VGA JPEG photos and uploads them to the API itself; the server stores them and sends them to Telegram. Also decided: photos are linked to the latest matching alarm event within 60 s, stored privately on the VPS for 90 days, and viewable by Master and Member; only the Master deletes. See `device-communication.md` section 6.

Decided on 30 Nov 2026 and implemented in ticket JB-005 (`api-contracts.md` sections 4.2.2 and 9):

- One photo per request, ESP32-CAM key only, answered `204` for a new photo and for a repeat. The order of the alarm and its photos does not matter: a photo links to an alarm received in the 60 s before it, and an alarm links photos received in the 60 s before it, at most 3 per alarm, on the server clock.
- Every photo is queued for Telegram under the category of its reason, linked or not, following the routing switches.
- The camera does not report failures; the server raises `camera.upload_failed` when a photo alarm has no photo 60 s after it was received and the camera has an active key.
- Files are named by the server under `EVIDENCE_DIR` and deleted with their rows 90 days after they were received.

The read routes and the authorized file route are implemented in JB-018 (`api-contracts.md` section 3); the screens are JB-019 to JB-022. The UI should display a clear empty state if no evidence exists. A photo has no upload status of its own: it is stored or it never arrived, and a missing photo is the `camera.upload_failed` event, which Device Diagnostics also reads. A thumbnail drawn in Figma is illustrative, not a real capture.

## 6. Login and password recovery flow

### 6.1 Login

1. User enters email and password in the Web or Mobile Login screen.
2. Client sends credentials over HTTPS to the Elysia login endpoint.
3. Backend validates credentials, applies rate limiting, and creates a server-side session in PostgreSQL.
4. Web receives the opaque session token in an HttpOnly cookie; Expo (React Native) receives an opaque token in the response body and stores it in platform secure storage.
5. Both clients use the same session validation and authorization service. Web requests carry the cookie; Mobile requests carry `Authorization: Bearer <token>`.
6. Backend checks token/session hash, expiry, revocation, and account active status.
7. Client navigates into the authenticated application only after actual success.
8. Logout revokes the current session on the server and clears the corresponding client credential.

The token is an opaque cryptographically random value, not a JWT. Only its hash is stored in PostgreSQL. Web state-changing requests require a CSRF token in a request header. Sessions last 7 days, or 30 days with Remember me, and multiple concurrent sessions are allowed. Token rotation remains TBD.

If the backend reports `must_change_password`, the web client stays on `/login` and shows a required overlay. No protected page or data loads until the backend confirms the password change. See [`authentication.md`](./authentication.md) section 5.1.

In the current Figma prototype, Sign in navigates to Dashboard for demonstration. That prototype behavior is not production authentication and must not be copied as an unconditional production route.

The frontend at `/login` uses this flow. A session with `must_change_password` stays on `/login` behind the required overlay.

### 6.2 Forgot password

1. User supplies full name and registered email.
2. User clicks `Send verification code`, which shares the same visual field/container as the six-digit verification code input.
3. If the name and email match an active account without a temporary password, backend sends a verification code through Resend from `no-reply@malp.web.id`. The response is the same either way. Backend applies a limit of 5 requests per hour per email and per IP, a 60-second resend cooldown, a 10-minute expiry, and a limit of 5 attempts.
4. User enters the received six-digit code and clicks Verify.
5. Backend verifies the code and returns a short-lived, one-time recovery grant.
6. The client stays on `/forgot-password` and shows an overlay with new password and confirmation fields.
7. Backend updates the password with the grant, revokes all sessions of that user, and creates no new session.
8. Client redirects to `/login`.

Recovery is not complete until step 7 succeeds. The overlay has no Figma design yet. See [`authentication.md`](./authentication.md) section 7.1.

The frontend must display requested/sent/invalid/expired/rate-limited/failure states based on backend responses. Never log or expose the verification code.

The frontend at `/forgot-password` uses this flow. See `authentication.md` section 7.2 for the implemented rules, including the name match and the exclusion of temporary-password accounts.

## 7. Master/member account management flow

```mermaid
flowchart TD
  M[Authenticated master account] --> LIST[View accounts in Settings / Profile]
  LIST --> ADD[Add account modal]
  LIST --> REMOVE[Choose member to remove]
  ADD --> AUTHZ[The Elysia backend authorizes master role]
  REMOVE --> CONFIRM[Confirm removal dialog]
  CONFIRM --> AUTHZ2[The Elysia backend authorizes master role and target]
  AUTHZ --> CREATE[Create member account with a generated temporary password]
  AUTHZ2 --> DELETE[Soft-delete member and revoke its sessions]
  CREATE --> SHOW[Show the temporary password once to the Master]
  SHOW --> REFRESH[Refresh account list]
  DELETE --> REFRESH
```

- Exactly one Master account exists per SmartSafe installation/workspace.
- Master can create Member accounts with a temporary password; Member must change it on first login before normal use.
- Member permissions are read-only.
- Master can deactivate Member accounts using soft delete; historical records/audit relationships are preserved.
- The sole Master cannot be removed through account-management operations.
- The first Master is created by a one-time protected CLI command.
- The server generates each temporary password and returns it once to the Master, who hands it to the Member. It expires after 24 hours.
- A hidden/disabled Remove button is not an authorization boundary. The Elysia backend must authorize the actor and target account server-side.
- The Figma design shows sample rows; no account is created or deleted merely by interacting with it. The frontend at `/settings` uses the real accounts API.

## 8. Device registration and connection flow

Transport, authentication, and the heartbeat timeout are decided (25 Nov 2026). The content of Settings / Device Connection was decided on 29 Nov 2026; its Figma design and handoff are ready as of 30 Nov 2026 (`docs/design/handoffs/settings-device-connection-design-handoff.md`, node `65:1823`). Steps 1, 3, and 5 are implemented in the API (ticket JB-002, 30 Nov 2026; `api-contracts.md` section 8), step 4 is implemented (ticket JB-003, 30 Nov 2026), and the API side of step 6 (ticket JB-006, 1 Dec 2026); the web page is implemented (JB-011, 1 Dec 2026) and the firmware side remains unimplemented:

1. The Master registers one logical SmartSafe (Device ID `JB-SAFE-0001`, name `SmartSafe`) and provisions each board (ESP32 Controller and ESP32-CAM) with its own Device Key/token, shown once, after entering the password again (`device-communication.md` section 4). Each step writes an audit entry without the key.
2. The token, Wi-Fi credentials, and API address are written into the Git-ignored `secrets.h` and flashed over USB (no setup portal).
3. The UI shows registration as `Active`/`Inactive` (Active while the ESP32 Controller has a key), separately from per-board Device Status `Online`/`Offline`/`Belum terhubung` (no active key or no heartbeat yet). Last Sync is the ESP32 Controller's heartbeat. The API computes all three; registration status must never be used as a connectivity status. After Revoke the board is `Belum terhubung` until its first heartbeat with a new key, and that heartbeat sends no "back online" message; after Rotate it turns Offline 90 s after its last heartbeat and stays so until it is flashed with the new key.
4. Each board sends a heartbeat every 30 s (`POST /api/v1/device/heartbeat`), which stores its time, firmware version, and RSSI. A board becomes Offline after 90 s without one: a sweep every 15 s records it, stores a `device.offline` event, and queues one `device.connectivity` message naming the board, and its next heartbeat stores a `device.online` event and queues one "back online" message. Readings older than 3 min are Stale. The status also carries the Device Diagnostics facts from the latest telemetry and, since JB-005, the newest photo and the newest `camera.upload_failed` (`diagnostics`, Master and Member). The page polls live data every 15 s.
5. The Member sees status-only sections; Device Provisioning and Safe PIN are Master only, and the API leaves the Device Key state and the Safe PIN status out of the Member's status response.
6. Safe PIN (`device-communication.md` section 4.2): the Master types the 6-digit PIN twice and the password again; the API stores only a salted SHA-256 verifier, sealed, bumps the config version, and audits the save without the PIN. The ESP32 Controller's next heartbeat answer carries the new version; it fetches the verifier from `GET /api/v1/device/config`, stores it, and reports the version in `applied_config_version`. The status then moves from `Menunggu brankas` to `Sudah diterapkan`, and the `pin_in_sync` diagnostics fact becomes `true`. Opening the safe never involves the server.

Never put device secrets in a public UI or repository. Connection status must come from a verifiable backend/device signal. The page has no Test Connection or Test Sensor button, because the server cannot reach a board.

## 9. Failure and recovery scenarios

The implementation should have explicit behavior and tests for:

- Device/network offline; stale or missing telemetry.
- Invalid/malformed sensor payload, duplicate events, and out-of-order timestamps.
- ESP restart or clock drift.
- Image capture/upload failure and unavailable evidence file.
- Email provider failure, invalid/expired code, too many attempts, and resend cooldown.
- Unauthorized account creation/removal, master-target removal attempts, and concurrent account changes.
- Telegram configuration/test/delivery failures, provider timeout, and retries.
- Bun + Elysia API unavailable or unauthorized/expired session.

Keep the stale/offline thresholds (3 min, 90 s) and OTP lifetimes in one shared place instead of repeating them in UI components.
