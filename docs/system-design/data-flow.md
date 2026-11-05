# SmartSafe Data Flow

**Status:** Describes confirmed conceptual flows and marks unresolved links as TBD. Bun + Elysia, PostgreSQL with Prisma, and hybrid Web/Mobile authentication are confirmed. This is not a final wiring, device protocol, retry, or event-rule specification. The web, API, and PostgreSQL will be hosted on one VPS, but deployment has not been configured.

See [`architecture.md`](./architecture.md) for component responsibilities and [`api-contracts.md`](./api-contracts.md) for proposed API operations. Shared engineering/security rules are in [`../frontend.md`](../frontend.md) and [`../backend.md`](../backend.md); repository-wide agent workflow is defined by root `AGENTS.md`.

## 1. System flow overview

```mermaid
flowchart TD
  INPUT[RFID / button / physical sensors] --> ESP[ESP32 main controller]
  ESP --> LOCAL[Local outputs: solenoid, buzzer, RGB LED, TFT]
  ESP -. "telemetry/event transport TBD" .-> ELYSIA[Bun + Elysia API]
  CAM[ESP32-CAM] -. "trigger and upload path TBD" .-> ELYSIA
  ELYSIA --> DB[(PostgreSQL)]
  ELYSIA -. "evidence file storage TBD" .-> OBJ[(Private object storage TBD)]
  WEB[React + TypeScript + Vite dashboard] -->|HTTPS + HttpOnly Cookie session| ELYSIA
  MOBILE[Expo (React Native) app] -->|HTTPS + Bearer opaque session token| ELYSIA
  ELYSIA -->|server-side delivery| TG[Telegram]
  ELYSIA -->|server-side delivery| DC[Discord]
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
  participant API as Bun + Elysia API (optional event ingestion)
  U->>R: Present card/tag
  R->>E: Credential identifier
  E->>E: Validate against approved access rules
  alt Credential valid
    E->>S: Trigger unlock/opening behavior
    Note over E,S: Valid RFID directly triggers the solenoid
  else Credential invalid
    E->>B: Behavior defined by official team rules
    Note over E,B: Exact invalid-credential outputs remain TBD
  end
  opt If logging/transport is implemented
    E-->>API: Access event (payload/auth contract TBD)
  end
```

Confirmed: RFID and button are the two access methods; a valid RFID credential directly triggers the solenoid. The details of tag enrollment, invalid-tag handling, duplicate scans, local feedback, audit retention, and device-to-server reporting remain TBD.

### 2.2 Physical button access

The button is confirmed as an alternate access method, but its semantics are not. Do not assume it unlocks immediately, confirms an RFID scan, acts as an emergency input, or performs another operation. The project team must define the behavior and any required safety/feedback handling before implementation.

### 2.3 Opening the safe from the mobile app

**CONFIRMED by the project owner (5 Nov 2026):** the mobile app can open the safe in two ways, and only the Master may use either. Members stay read-only. The API has no unlock route yet. The mobile app has a demo of method A that unlocks nothing and contacts no server (`apps/mobile/src/features/unlock/`). The web dashboard has no unlock control.

**A. One-time code typed on the safe's keypad.** The Master must be at the safe.

```mermaid
sequenceDiagram
  participant M as Mobile app (Master)
  participant API as Bun + Elysia API
  participant E as ESP32 main controller
  participant S as Solenoid

  M->>M: Confirm the user (account password or fingerprint/face, not the device PIN)
  M->>API: Request an unlock code
  API->>API: Check Master role, rate limit, generate a short-lived single-use code
  API-->>M: Code and expiry
  Note over M: The Master types the code on the safe's keypad
  E->>API: Submit the typed code (transport TBD)
  API->>API: Check code, expiry, single use, attempt limit
  API-->>E: Allow or deny
  E->>S: Open when allowed
  E->>API: Report the result
  M->>API: Poll status: waiting, confirmed, expired, locked out, or cancelled
```

**B. Remote unlock command.** The Master can be anywhere.

```mermaid
sequenceDiagram
  participant M as Mobile app (Master)
  participant API as Bun + Elysia API
  participant E as ESP32 main controller
  participant S as Solenoid

  M->>M: Confirm the user (account password or fingerprint/face, not the device PIN)
  M->>API: Request remote unlock
  API->>API: Check Master role, rate limit, record the request
  API->>E: Authenticated command bound to this device, with expiry (transport TBD)
  E->>E: Verify the command and reject replays
  E->>S: Open
  E->>API: Report the result
  API-->>M: Result
```

Requirements for both methods:

- The API decides. It checks the Master role on every request; hiding the control from Members in the app is not enough.
- Codes come from a secure random source, are bound to the user and device, expire quickly, work once, can be cancelled, and have an attempt limit. Requests are rate-limited.
- The device authenticates to the API, and every command is bound to that device, expires, and cannot be replayed.
- Every request and result is recorded as an event (who, which method, when, result) and can be routed to notifications.
- A reported success means the command ran, not that the door is physically open, unless lock-position feedback exists.
- Neither method works while the safe or the API is offline. RFID remains the local access method.

Still TBD:

- Keypad hardware. It is not in the hardware catalog yet.
- Code length, lifetime, and attempt limit. The demo uses 4 digits and 120 seconds as placeholders.
- Whether remote unlock needs a stronger confirmation than method A, such as entering the password again.
- The server-to-device command path, which depends on the device transport.
- How long the solenoid stays open and when it locks again.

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
  E-->>API: Telemetry/event (transport and payload TBD)
  API->>API: Authenticate device and validate payload
  API->>DB: Persist reading/event (schema TBD)
  UI->>API: Request latest reading/history
  API-->>UI: Valid data + measured/occurred timestamp
  UI->>UI: Render state and data freshness honestly
```

- Sensors currently identified: SHT31 (temperature/humidity), MPU6050 (movement/shock), reed switch (door state).
- Sensor sampling schedule, raw versus derived metrics, units, calibration, payload schema, retry behavior, and duplicate-event handling are TBD.
- The dashboard must distinguish current, stale, unknown, offline, and missing data once the agreed freshness rules are available. Absence of data must not be represented as normal/safe.
- The official group alarm rules are fixed for dashboard users. The exact values/conditions must be transcribed from the group's official table. Do not guess from mock UI values or the ambiguous note `SHT31 125°C`.

## 4. Event-to-alert and notification routing

The flow separates **event/rule detection** from **notification destination**:

1. Device/authoritative logic detects a condition using the group's approved fixed rules.
2. The system emits or records a canonical event with its event code, timestamp, source, and severity if applicable.
3. The Elysia backend applies configured notification routing for that event category.
4. The Elysia backend sends to Telegram and/or Discord server-side, records the verifiable delivery/test result, and exposes safe status metadata to the dashboard.
5. The UI shows failure/unknown when delivery could not be verified; it must not claim that an alert was delivered merely because a channel is configured.

Settings/Notifications may turn delivery on/off per event category and channel after that capability is agreed. These controls do **not** change thresholds, alarm triggers, solenoid behavior, buzzer behavior, or other fixed physical rules.

Telegram bot tokens and Discord webhook URLs are secrets. Keep full values server-side; the browser may show masked values and connection/delivery status only. Final event catalogue, message templates, retries, delivery guarantees, and storage of delivery history are TBD.

## 5. Camera and evidence flow

```mermaid
sequenceDiagram
  participant E as ESP32 controller
  participant C as ESP32-CAM
  participant API as Bun + Elysia API
  participant OBJ as Object storage TBD
  participant DB as PostgreSQL
  participant UI as Camera & Evidence page
  E-->>C: Capture trigger or coordination (mechanism TBD)
  C->>C: Capture image
  C-->>API: Upload or make image available (path TBD)
  API->>API: Authenticate/validate upload, type, size, and relation
  API->>OBJ: Store image file (provider and bucket TBD)
  API->>DB: Store metadata and storage key
  UI->>API: Request evidence metadata
  API-->>UI: Metadata + authorized image URL/reference
```

Confirmed: ESP32-CAM is a separate camera board, and the dashboard has a Camera & Evidence gallery. Still TBD: what event triggers a photo, how ESP32 and camera coordinate, who uploads the photo, supported image formats, size limits, private storage provider/bucket, storage-key format, retention, event relation, signed-URL policy, and permissions.

The UI should display a clear empty state if no evidence exists, and a failed/pending upload status when the backend can verify that condition. A thumbnail drawn in Figma is illustrative, not a real capture.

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

The Settings / Device Connection page is a placeholder for a future flow:

1. Select or determine the connection method (TBD).
2. Register/identify ESP32 and ESP32-CAM (identity/authentication TBD).
3. Configure the agreed server endpoint and required network settings using a secure process.
4. Verify a real heartbeat and incoming telemetry.
5. Show Connected/Offline/Unknown based on the approved heartbeat timeout and freshness rules (TBD).

Never put device secrets in a public UI or repository. Connection status must come from a verifiable backend/device signal, not merely from clicking Test connection.

## 9. Failure and recovery scenarios

The implementation should have explicit behavior and tests for:

- Device/network offline; stale or missing telemetry.
- Invalid/malformed sensor payload, duplicate events, and out-of-order timestamps.
- ESP restart or clock drift.
- Image capture/upload failure and unavailable evidence file.
- Email provider failure, invalid/expired code, too many attempts, and resend cooldown.
- Unauthorized account creation/removal, master-target removal attempts, and concurrent account changes.
- Telegram/Discord configuration/test/delivery failures, provider timeout, and retries.
- Bun + Elysia API unavailable or unauthorized/expired session.

Until specific timing policies are selected, do not bake guessed stale/offline thresholds or OTP lifetimes into multiple UI components.
