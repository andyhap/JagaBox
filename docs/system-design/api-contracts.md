# SmartSafe API Contracts

**Status:** Section 2.1 lists the implemented routes, and their contracts are in sections 4, 4.3, 5.3, 5.4, 6, 7, and 8, with evidence storage in section 9. All other routes and payloads remain **PROPOSAL**, not evidence that endpoints exist. Bun + Elysia, PostgreSQL with Prisma, and hybrid Web/Mobile authentication are confirmed architectural decisions. Recovery email uses Resend. Device transport is HTTPS with a per-board token (decided 25 Nov 2026, `device-communication.md`); the device guard, `GET /api/v1/device/whoami`, and the Device Connection settings routes are implemented (ticket JB-002, 30 Nov 2026), and so are the heartbeat and telemetry routes with the Offline sweep (ticket JB-003, 30 Nov 2026), the events route with the server's temperature and humidity notifications (ticket JB-004, 30 Nov 2026), the evidence photo upload with private storage, Telegram photos, and the `camera.upload_failed` check (ticket JB-005, decided 30 Nov 2026, implemented 1 Dec 2026), and the Safe PIN sync: the Master's Safe PIN route, `GET /api/v1/device/config`, and the Safe PIN config version in the heartbeat (ticket JB-006, decided and implemented 1 Dec 2026). The final deployment configuration remains TBD. The API will be hosted on a VPS and served under `/api` on the same domain as the web client; this is not configured yet.

Related docs: [`architecture.md`](./architecture.md), [`data-flow.md`](./data-flow.md), [`database.md`](./database.md), [`authentication.md`](./authentication.md), and [`authorization.md`](./authorization.md).

## 1. Contract principles

- The Bun + Elysia API is the trusted server-side boundary for application authentication, authorization, data validation, account lifecycle, notification configuration, device ingestion, and protected evidence access.
- The frontend is a React + TypeScript + Vite SPA in `apps/web/`; the Bun + Elysia API lives in `apps/api/`. It must not treat a Figma prototype or mock state as a real API result.
- Validate all input server-side, including query parameters, request bodies, upload content, and device messages.
- Do not expose passwords, password hashes, recovery codes, Telegram bot tokens, device secrets, raw internal errors, or unnecessary sensitive RFID identifiers.
- Use a consistent timestamp policy and explicit timezone; ISO 8601 with timezone is preferred for API timestamps.
- Return safe, consistent validation/auth/not-found/rate-limit/service errors. Do not return stack traces or provider secrets.
- Bound request sizes and result counts. Paginate event/evidence collections where needed.
- Consider device retries, duplicate payloads, request timeouts, idempotency, and out-of-order event timestamps.
- Use HTTPS/TLS and certificate verification in production.
- Web authentication uses a server-side session token in an HttpOnly cookie; state-changing cookie-authenticated requests require CSRF protection.
- Expo (React Native) uses an opaque random session token in `Authorization: Bearer`; store it in platform secure storage backed by Android Keystore/iOS Keychain.
- Store only a hash of opaque session tokens in PostgreSQL. Do not use JWT as an implicit substitute for the agreed opaque token.
- Web and Mobile share the same user identity, session table, expiry/revocation checks, and authorization service.
- Devices authenticate with `Authorization: Bearer jbx_dev_…`, a per-board token; the server stores only its SHA-256 hash (`device-communication.md` section 4).
- Route Telegram notification delivery from the server. Never send the Bot Token to a browser client to deliver a message directly.
- Do not create a remote solenoid-unlock endpoint unless the team explicitly approves remote control scope and threat model.

## 2. Status vocabulary

- **CONFIRMED requirement** — feature/behavior has been agreed, but this does not imply that a route already exists.
- **PROPOSAL** — candidate route/operation for implementation review.
- **TBD** — request/response details or policies are not yet decided.

All candidate routes below are PROPOSAL unless explicitly found in the actual `apps/api/` source code and verified. Section 2.1 lists the routes currently implemented. The web client calls the auth, recovery, profile, account, and notification routes through `apps/web/src/lib/api/`. The Device Connection routes are called by the web page `/settings/device-connection` (ticket JB-011, 1 Dec 2026; `apps/web/src/lib/api/endpoints.ts`).

## 2.1 Routes currently implemented in the repository

| Method | Endpoint | Current behavior | Status |
|---|---|---|---|
| `GET` | `/` | Returns API name and a simple running status | Implemented local scaffold |
| `GET` | `/health` | Returns a health/status JSON payload | Implemented local scaffold |
| `POST` | `/api/v1/auth/login` | Verifies credentials and creates a session | Implemented, see section 5.3 |
| `POST` | `/api/v1/auth/logout` | Revokes the current session | Implemented, see section 5.3 |
| `GET` | `/api/v1/auth/me` | Returns the current session state | Implemented, see section 5.3 |
| `POST` | `/api/v1/auth/password-recovery/request-code` | Sends a recovery code | Implemented, see section 5.4 |
| `POST` | `/api/v1/auth/password-recovery/verify-code` | Exchanges a code for a recovery grant | Implemented, see section 5.4 |
| `POST` | `/api/v1/auth/password-recovery/reset` | Sets a new password with the grant | Implemented, see section 5.4 |
| `GET` | `/api/v1/profile` | Returns the signed-in user's profile | Implemented, see section 4.3 |
| `PATCH` | `/api/v1/profile` | Updates the Master's name | Implemented, see section 4.3 |
| `POST` | `/api/v1/profile/change-password` | Changes the signed-in user's password | Implemented, see section 4.3 |
| `GET` | `/api/v1/accounts` | Lists active accounts | Implemented, see section 6.2 |
| `POST` | `/api/v1/accounts` | Creates a Member | Implemented, see section 6.2 |
| `DELETE` | `/api/v1/accounts/{accountId}` | Deactivates a Member | Implemented, see section 6.2 |
| `GET` | `/api/v1/settings/notifications` | Returns the Telegram configuration status and routing | Implemented, see section 7.1 |
| `PUT` | `/api/v1/settings/notifications/destinations/telegram` | Saves the Telegram bot and group | Implemented, see section 7.1 |
| `POST` | `/api/v1/settings/notifications/destinations/telegram/test` | Sends a test message | Implemented, see section 7.1 |
| `PUT` | `/api/v1/settings/notifications/routing` | Saves per-category routing | Implemented, see section 7.2 |
| `GET` | `/api/v1/settings/notifications/deliveries` | Returns the delivery summary and history | Implemented, see section 7.3 |
| `GET` | `/api/v1/settings/device-connection` | Returns the SmartSafe, its two boards, the diagnostics facts, and (Master only) the Device Key state | Implemented, see section 8.1 |
| `POST` | `/api/v1/settings/device-connection/smart-safe` | Registers the one SmartSafe | Implemented, see section 8.2 |
| `POST` | `/api/v1/settings/device-connection/components/{kind}/key` | Creates a board's Device Key | Implemented, see section 8.3 |
| `POST` | `/api/v1/settings/device-connection/components/{kind}/key/rotate` | Replaces a board's Device Key | Implemented, see section 8.3 |
| `POST` | `/api/v1/settings/device-connection/components/{kind}/key/revoke` | Revokes a board's Device Key | Implemented, see section 8.3 |
| `PUT` | `/api/v1/settings/device-connection/safe-pin` | Saves a new safe PIN (as a verifier, never the digits) and bumps the config version | Implemented, see section 8.4 |
| `POST` | `/api/v1/settings/device-connection/safe-pin/reset` | Sends the safe back to its firmware PIN: drops the verifier and bumps the config version | Implemented (JB-013), see section 8.4 |
| `GET` | `/api/v1/device/whoami` | Names the board that owns the Device Key (device token only) | Implemented, see section 4 |
| `POST` | `/api/v1/device/heartbeat` | Stores a board's heartbeat and answers with the config version (device token, both boards) | Implemented, see section 4.1 |
| `GET` | `/api/v1/device/config` | Returns the Safe PIN verifier and its config version (device token, ESP32 Controller only) | Implemented, see section 4.2.3 |
| `POST` | `/api/v1/device/telemetry` | Stores one telemetry reading (device token, ESP32 Controller only) | Implemented, see section 4.2 |
| `POST` | `/api/v1/device/events` | Stores one device event and queues its Telegram message when the code is mapped (device token, ESP32 Controller only) | Implemented, see section 4.2.1 |
| `POST` | `/api/v1/device/evidence` | Stores one alarm photo, links it to its alarm, and queues it for Telegram (device token, ESP32-CAM only) | Implemented, see section 4.2.2 |

Schema validation runs before the session check, so a request with an invalid body gets `422` even without a session. This reveals only the field shape documented here, never account data. The same holds for the device key check on the heartbeat, telemetry, and events routes (section 4). The evidence route checks only its headers before the device key; it reads and checks the photo after the key (section 4.2.2).

`GET /` and `GET /health` are a connectivity smoke test, not the production API contract.

## 3. Dashboard read endpoints (implemented, JB-018)

Implemented on 3 Dec 2026 in ticket JB-018 (`apps/api/src/routes/smartsafe.ts`, `apps/api/src/services/dashboard.ts`), with the decisions in JB-009. Every route needs a signed-in session (cookie or Bearer) without a pending temporary-password change. Master and Member read everything; only the Master deletes a photo. Answers carry `Cache-Control: no-store`, except the photo file. No route returns a storage key, a Device Key, an RFID identifier, or PIN data.

| Method | Endpoint | Who | Answer |
|---|---|---|---|
| `GET` | `/api/v1/smartsafe/overview` | Master, Member | `smart_safe` and `components` (the same shape as Settings / Device Connection, without provisioning or diagnostics), `telemetry` (latest reading or `null`), `recent_events` (5 newest), `last_24h` (`events` by severity, `photos`, `upload_failures`), `latest_evidence` (or `null`) |
| `GET` | `/api/v1/smartsafe/telemetry/latest` | Master, Member | `{ telemetry, stale_after_s: 180 }` |
| `GET` | `/api/v1/smartsafe/telemetry/trend` | Master, Member | The last 24 hours in 5-minute buckets: `{ since, until, bucket_s: 300, points: [{ at, samples, temperature_c: { avg, min, max }, humidity_pct: { avg, min, max } }] }`. Buckets without readings are left out; values are rounded to 0.1 and are `null` when every reading in the bucket was `null`. |
| `GET` | `/api/v1/smartsafe/events` | Master, Member | `{ since, events, next_cursor }`, newest first |
| `GET` | `/api/v1/smartsafe/evidence` | Master, Member | `{ since, summary: { photos, linked, upload_failures_24h }, evidence, next_cursor }`, newest first. The summary counts the whole range and ignores the reason and reference filters. |
| `GET` | `/api/v1/smartsafe/evidence/{id}` | Master, Member | One photo, or `404 not_found` |
| `GET` | `/api/v1/smartsafe/evidence/{id}/file` | Master, Member | The JPEG bytes (`Content-Type: image/jpeg`, `Cache-Control: private, no-cache`, `ETag` = the SHA-256 in quotes, `X-Content-Type-Options: nosniff`); `304` when `If-None-Match` matches; `404 not_found` when the row or the file is gone |
| `DELETE` | `/api/v1/smartsafe/evidence/{id}` | Master | `204`. Permanent. Needs the CSRF header with a cookie session. Removes the file, then the row with an `evidence.deleted` audit entry. `404` when already gone. |

**Telemetry view:** `{ received_at, occurred_at, temperature_c, humidity_pct, door: "open" | "closed", lock: "locked" | "unlocked", stale }`. `stale` is true when the reading is more than 3 minutes old (server time). Offline and Not connected come from `components[].status` (90 s rule, section 4).

**Event view:** `{ id, ref, code, severity, source, payload, occurred_at, received_at, evidence: [{ id, ref }], smart_safe: { device_id, deregistered } }`. `smart_safe` names the SmartSafe the row came from (JB-014 follow-up, 3 Dec 2026); the apps label a row with `<device_id> (old safe)` only when `deregistered` is true. `ref` is the first 8 hex characters of the UUID; the apps show it as `EVT-<ref>`. `source` is `esp32`, `esp32_cam`, or `server` (server events have no board event id). `payload` is the stored, filtered payload (`method`, `peak_g`) or `null`. Alerts are not a separate resource: the apps filter this list.

**Evidence view:** `{ id, ref, reason: "door_forced" | "shock" | "access_failed", event: { id, ref, code, severity } | null, captured_at, received_at, width, height, byte_size, file_url, smart_safe: { device_id, deregistered } }`, with `smart_safe` as in the event view. The apps show `ref` as `EV-<ref>`. `captured_at` is `null` when the camera clock was not synced; show `received_at` then. `event` is `null` when no alarm matched within 60 s. There is no upload status per photo; a missing photo is a `camera.upload_failed` event.

**Query parameters (lists):**

- `range`: `24h`, `7d`, `30d` (default), `90d`, measured on `received_at`.
- Events: `severity` (`info`, `warning`, `critical`), `code` (a catalog code, `422` otherwise), `source` (`esp32`, `esp32_cam`, `server`).
- Evidence: `reason` (`door_forced`, `shock`, `access_failed`).
- `ref`: 4 to 8 hex characters, any case; matches the start of the UUID. There is no free-text search, because event titles are made by the apps in each language.
- `limit`: 1 to 50 (events default 20, evidence default 24); `cursor`: the `next_cursor` of the previous page. A bad cursor is `422` ("start again from the first page").

## 4. Device routes

Every route under `/api/v1/device/*` uses the device guard (`apps/api/src/lib/device-guard.ts`, implemented in ticket JB-002 on 30 Nov 2026). Implemented: `GET /api/v1/device/whoami` (JB-002), `POST /api/v1/device/heartbeat` and `POST /api/v1/device/telemetry` (JB-003, 30 Nov 2026; sections 4.1 and 4.2), `POST /api/v1/device/events` (JB-004, 30 Nov 2026; section 4.2.1), `POST /api/v1/device/evidence` (JB-005, 1 Dec 2026; section 4.2.2), and `GET /api/v1/device/config` (JB-006, 1 Dec 2026; section 4.2.3).

**Device guard (implemented):**

- Reads only `Authorization: Bearer jbx_dev_…` (the scheme is case-insensitive; exactly one token). Cookies are ignored, so a signed-in browser cannot reach a device route. The token must match `jbx_dev_` + 43 base64url characters; a malformed token is refused without a database lookup.
- Looks up the SHA-256 digest among keys that are not revoked, on every request and without a cache, so a revoked or rotated key stops working at the next request. The token is never logged or echoed.
- A missing, malformed, unknown, or revoked token, and a user session token, all get the same answer: `401` with `{"error":{"code":"unauthenticated","message":"Authentication failed."}}`.
- Rate limits, in this order, both returning `429 rate_limited` with `Retry-After` in seconds:
  1. Per client IP: 30 failed attempts per 15 minutes. The attempt is counted before the hash and lookup and refunded when the token is valid, so only failures add up and parallel guesses cannot pass the limit. Once reached, every request from that IP is refused, even with a valid token, until the window ends. The IP comes from `TRUSTED_PROXY_IP_HEADER` behind the reverse proxy, as for login.
  2. Per board (component): 120 requests per minute.
- A route can name the board it accepts (`esp32` or `esp32_cam`); the other board then gets `403 forbidden` ("This board cannot use this route."). `POST /api/v1/device/telemetry` and `POST /api/v1/device/events` accept only `esp32`, `POST /api/v1/device/evidence` accepts only `esp32_cam`, and `GET /api/v1/device/config` accepts only `esp32` (JB-006).
- A device token is refused on every user route with the session `401 unauthenticated` (section 5.3), because it is not a session token.
- The limit counters live in the API process, like the other rate limits; a restart clears them.
- Every device route answers with `Cache-Control: no-store`.

`GET /api/v1/device/whoami` returns `200`:

```json
{ "id": "6f1c…", "kind": "esp32", "name": "ESP32 Controller", "device_id": "JB-SAFE-0001" }
```

`id` is the component's UUID, `kind` is `esp32` or `esp32_cam`, `name` is `ESP32 Controller` or `ESP32-CAM`, and `device_id` is the SmartSafe's Device ID. It changes nothing and exists to test a board's key and the guard.

**Request bodies of the heartbeat, telemetry, and events routes (implemented, JB-003 and JB-004).** The evidence route takes a raw JPEG instead and checks it in a different order (section 4.2.2):

- The body must be `application/json`, otherwise `415 unsupported_media_type`.
- At most 2 KB. A larger body gets `413 payload_too_large` ("The request body is too large."), decided from `Content-Length` when it is sent and otherwise while reading, which stops as soon as the limit is passed, so a chunked body is never read whole. Broken JSON gets `400 invalid_body`.
- Number fields must be JSON numbers; a numeric string such as `"27"` is refused. Unknown fields are ignored.
- Schema errors return `422 validation_failed` with `fields` naming the field, as on the user routes.
- These body checks (415, 413, 400, and the schema's 422) run **before** the device key check, like schema validation before the session check on user routes (section 2.1). They reveal only the documented field shape, never stored data, and they do not count toward the failed-key limit. The `occurred_at` range check in section 4.2 runs after the key check, and so do the event's date check and payload check (section 4.2.1).

### 4.1 Heartbeat (implemented)

`POST /api/v1/device/heartbeat`, both boards, every 30 s (`device-communication.md` sections 3 and 5). Decided by the project owner on 30 Nov 2026 (ticket JB-003).

```json
{ "firmware_version": "1.0.0", "rssi_dbm": -61, "uptime_s": 3600, "applied_config_version": 0 }
```

| Field | Required | Rule | Stored |
|---|---|---|---|
| `firmware_version` | yes | 1 to 32 characters from `0-9 A-Z a-z . _ + -` | `device_components.firmware_version` |
| `rssi_dbm` | yes | whole number, −127 to 0 | `device_components.rssi_dbm` |
| `uptime_s` | no | whole number, 0 to 4,294,967 (about 49.7 days) | no; accepted for the firmware's convenience |
| `applied_config_version` | no | whole number, 0 to 2,147,483,647: the Safe PIN config version the board holds, `0` when it holds none | `device_components.applied_config_version`, for the ESP32 Controller only; ignored for the ESP32-CAM (JB-006, `device-communication.md` section 4.2) |

It returns `200` with the Safe PIN config version the board should hold (JB-006, 1 Dec 2026). For the ESP32 Controller this is the current `safe_pins.config_version` (`database.md` section 2.12): `0` while the Master has never saved a PIN, `1` after the first save, and one more after every later save. The ESP32-CAM holds no config, so its answer is always `0`:

```json
{ "config_version": 2 }
```

When the number differs from the version the ESP32 Controller holds, it fetches the new PIN data from `GET /api/v1/device/config` (section 4.2.3). The heartbeat answer needs no decryption, so it keeps working when the stored PIN data cannot be opened.

Effects (`apps/api/src/services/device-telemetry.ts`):

- Sets the board's `last_seen_at` to the server time, stores `firmware_version` and `rssi_dbm`, and sets `connectivity` to `online` (`database.md` section 2.3). No heartbeat history is kept.
- If the board was `offline`, the same transaction stores a `device.online` event row (`database.md` section 2.5) and queues one `device.connectivity` message with the detail "ESP32 Controller is back online." or "ESP32-CAM is back online.". Of parallel heartbeats only one claims the reconnect.
- A board that was `not_connected` (`Belum terhubung`: never sent a heartbeat with its current key, or its key was revoked) becomes `online` without an event row or a message.
- The update requires an active key, so a Revoke that commits while a heartbeat is in flight wins and the board stays `not_connected`.
- Safe PIN sync (JB-006): when the heartbeat is stored (including one that brings the board back from `offline`), the board is the ESP32 Controller, and `applied_config_version` is sent, the value is stored in `device_components.applied_config_version`. `config_applied_at` is set to the server time only when the value differs from the stored one (or none was stored), so it tells when the safe first reported that version. A heartbeat without the field leaves both columns as they are. The ESP32-CAM's value is never stored.

### 4.2 Telemetry (implemented)

`POST /api/v1/device/telemetry`, ESP32 Controller only, every 60 s. The ESP32-CAM gets `403 forbidden`. Decided by the project owner on 30 Nov 2026 (ticket JB-003).

```json
{ "occurred_at": "2026-11-30T10:00:00Z", "temperature_c": 27.4, "humidity_pct": 58, "door": "closed", "lock": "locked" }
```

| Field | Required | Rule |
|---|---|---|
| `occurred_at` | no | ISO 8601 date and time with `Z` or `±hh:mm`, at most 40 characters. Device time after NTP sync; leave it **out** while the clock is not synced (`null` is refused). Refused with `422` (`fields.occurred_at`) when it is more than 5 min ahead of the server or before `2026-01-01T00:00:00Z` |
| `temperature_c` | yes | number from −40 to 125 (SHT31 range), or `null` when the SHT31 gave no valid reading |
| `humidity_pct` | yes | number from 0 to 100, or `null` when the SHT31 gave no valid reading |
| `door` | yes | `open` or `closed` (reed switch) |
| `lock` | yes | `locked` or `unlocked` (software lock state) |

It returns `204` with no body and stores one `telemetry_readings` row with the server's `received_at`; `occurred_at` stays `null` when it was left out (`database.md` section 2.4). Rows are deleted 90 days after `received_at` by the existing cleanup job. Telemetry has no `event_id`: a retried message is stored again. Each reading also feeds the server's temperature and humidity checks, in the same transaction ("Temperature and humidity messages" below).

### 4.2.1 Events (implemented)

`POST /api/v1/device/events`, ESP32 Controller only, sent when something happens (`device-communication.md` sections 3 and 3.1). The ESP32-CAM gets `403 forbidden`. One event per request. Decided by the project owner on 30 Nov 2026 (ticket JB-004); the code is `apps/api/src/routes/device.ts`, `apps/api/src/lib/event-catalogue.ts`, and `apps/api/src/services/device-events.ts`.

```json
{ "event_id": "01JDX3Z7K8Q2M5N4P6R8S0T2V4", "code": "access.denied", "occurred_at": "2026-11-30T10:00:00Z", "payload": { "method": "pin" } }
```

The board is identified by its Device Key, so the body has no `device_id`.

| Field | Required | Rule |
|---|---|---|
| `event_id` | yes | 1 to 64 characters from `0-9 A-Z a-z . _ : -`. The idempotency key, unique per board. The firmware should use a ULID; whatever it uses must stay unique across reboots and reflashes, because a repeated `event_id` is ignored |
| `code` | yes | One of the eight device codes in `device-communication.md` section 3.1: `access.granted`, `access.denied`, `alarm.access_failed`, `alarm.door_forced`, `alarm.shock`, `alarm.cleared`, `door.opened`, `door.closed`. Any other code, including the server's own codes, gets `422` |
| `occurred_at` | no | Same format as telemetry: ISO 8601 date and time with `Z` or `±hh:mm`, at most 40 characters; leave it **out** while the clock is not synced (`null` is refused). A malformed value, or one that is not a real date (such as month 13), gets `422`. **Unlike telemetry**, a time more than 5 min ahead of the server or before `2026-01-01T00:00:00Z` is not refused: the event is stored with `occurred_at` `null`, so a buffered event is never lost to a bad clock |
| `payload` | no | A JSON object with the fields allowed for the code (below). `null`, a string, a number, or an array gets `422` with `fields.payload` |

Payload fields per code; every other code takes none:

| Code | Field | Required | Rule |
|---|---|---|---|
| `access.denied` | `method` | yes | `rfid` or `pin` |
| `alarm.access_failed` | `method` | no | `rfid` or `pin`, the last failed attempt |
| `alarm.cleared` | `method` | no | `rfid` or `pin` |
| `alarm.shock` | `peak_g` | no | JSON number from 0 to 16 |

- A wrong value, or a missing required field, gets `422 validation_failed` with the key `payload/method` or `payload/peak_g` in `fields`.
- Fields the code does not allow, such as an RFID UID or PIN digits sent by mistake, are dropped without an error and never stored. A payload with nothing left, or none at all, is stored as `null`. Unknown top-level fields are ignored, as on the other device routes.
- The payload check and the date check run after the device key check. The payload is checked by the API rather than the body schema because Elysia's `t.Object` and `t.Record` would turn a string or an array into an object instead of refusing it.

It returns `204` with no body, both for a new event and for a repeat, so a retry never looks like a failure.

Effects:

- A new event is stored as one `device_events` row (`database.md` section 2.5) with the board, its `event_id`, the code, the severity from the catalogue, the kept payload, `occurred_at` (or `null`), and the server's `received_at`. Rows are deleted 365 days after `received_at` by the cleanup job.
- A repeat (same board, same `event_id`) changes nothing and queues nothing, even when its code or payload differ: the first one stored wins. Of parallel repeats only one is stored (unique index, the insert skips duplicates).
- In the same transaction, a new event whose code has a Telegram category queues one message: `alarm.access_failed` → `access.denied`, `alarm.door_forced` → `alarm.door_forced`, `alarm.shock` → `motion.unexpected`, `door.opened` and `door.closed` → `door.state_changed` (default Off). `access.granted`, `access.denied`, and `alarm.cleared` are stored but never notify; `access.denied` never notifies alone, even three in a row, because the ESP32 sends `alarm.access_failed` on the third failure.
- Whether a message is actually queued follows the Telegram settings and the routing of its category (section 7); the event is stored either way. The message time is `occurred_at` when it was stored, otherwise `received_at`.
- A new `alarm.door_forced`, `alarm.shock`, or `alarm.access_failed` event also links the photos of its reason that arrived in the 60 s before it, and starts the 60 s check that raises `camera.upload_failed` when no photo arrives (section 4.2.2).

Detail lines (`apps/api/src/lib/event-catalogue.ts`), plain English, never an RFID identifier or PIN digits:

| Code | Detail line |
|---|---|
| `alarm.door_forced` | `Door opened while the safe was locked.` |
| `alarm.shock` | `Shock detected while the safe was locked.` |
| `alarm.access_failed` | `Alarm after 3 failed attempts.`, plus ` Last attempt: wrong card.` or ` Last attempt: wrong PIN.` when `method` was sent |
| `door.opened` / `door.closed` | `Door opened.` / `Door closed.` |
| `device.offline` / `device.online` | `<board> went offline (no heartbeat for 90 s).` / `<board> is back online.` |
| `environment.temperature_high` | `Temperature <value> °C, above 45 °C for 2 readings.` |
| `environment.humidity_high` | `Humidity <value> % RH, above 80 % for 1 hour.` |
| `camera.upload_failed` | `No photo arrived from the ESP32-CAM within 60 s of the alarm.` (section 4.2.2) |

`<value>` is the reading that completed the run, rounded to one decimal.

**Firmware retry rule** (decided 30 Nov 2026), for the offline event buffer (`device-communication.md` section 5):

| Answer | Firmware action |
|---|---|
| `2xx` (`204`) | Sent: remove the event from the buffer. A repeat also answers `204`. |
| `400`, `413`, `415`, `422` | The event can never be accepted as sent: drop it instead of retrying. |
| `401`, `429`, `5xx`, network error or timeout | Keep it and retry with a growing delay; after `429`, wait at least `Retry-After`. |
| `403` | Wrong board key: the board was flashed with the ESP32-CAM's key. Retrying does not help until it is flashed with the ESP32 Controller's key. |

### Offline and reconnect messages (implemented)

A sweep in the API process (`ConnectivityMonitor`, every 15 s) marks a board `offline` when it is `online`, has an active key, and its `last_seen_at` is older than 90 s. In the same transaction it stores a `device.offline` event row (`database.md` section 2.5) and queues one `device.connectivity` message with the detail "ESP32 Controller went offline (no heartbeat for 90 s)." (or "ESP32-CAM …") and `occurred_at` = last heartbeat + 90 s. A heartbeat from an `offline` board likewise stores a `device.online` row with its message (section 4.1). Each board raises its own messages. The sweep does nothing in the first 90 s after the API starts, so boards can reach a restarted API first. The conditional update makes each transition happen once, even with a heartbeat in between or a second API process. Whether a message is actually queued follows the Telegram settings and the routing of `device.connectivity` (section 7); the state changes and the event row is stored either way.

### Temperature and humidity messages (implemented)

Each telemetry reading is checked by the server in the same transaction that stores it (`apps/api/src/services/device-telemetry.ts`; limits in `device-communication.md` section 9; ticket JB-004, 30 Nov 2026):

- **Temperature:** when the two latest valid temperature readings are both above 45 °C, the server stores an `environment.temperature_high` event row and queues one `environment.threshold` message. A reading below 40 °C re-arms it.
- **Humidity:** when valid humidity readings have stayed above 80 % for at least 60 min, measured from the first to the latest reading of the run, the server stores an `environment.humidity_high` event row and queues one `environment.threshold` message. A reading below 75 % re-arms it.
- Comparisons are strict: exactly 45 °C or 80 % breaks a run, and exactly 40 °C or 75 % does not re-arm. A `null` reading is skipped, so a single invalid SHT31 reading between hot readings does not break a run, but a gap of more than 3 min between two valid readings does. Runs follow the server clock (`received_at`), not the device time.
- Each limit fires once per crossing. The state is kept in `device_components.temperature_alerted_at` and `humidity_alerted_at` (`database.md` section 2.3): set by a conditional update when the alert fires, so parallel readings fire once, and cleared by the re-arm reading. It is set, and the event row stored, even when Telegram is off or `environment.threshold` is routed Off; turning routing On later sends nothing for that crossing.
- The event row belongs to the ESP32 Controller, with `occurred_at` and `received_at` set to the server time of the reading that completed the run.

### 4.2.2 Evidence photos (implemented)

`POST /api/v1/device/evidence`, ESP32-CAM only, one photo per request, sent after the ESP32 tells the camera to take photos on an alarm (`device-communication.md` section 6). The ESP32 Controller gets `403 forbidden`. Decided by the project owner on 30 Nov 2026 (ticket JB-005); the code is `apps/api/src/routes/device.ts`, `apps/api/src/lib/jpeg.ts`, `apps/api/src/lib/evidence-store.ts`, and `apps/api/src/services/evidence.ts`.

The body is the raw JPEG, sent as `Content-Type: image/jpeg` (parameters such as `; charset` are ignored). There is no JSON, no multipart form, and no file name; everything else travels in headers:

```http
POST /api/v1/device/evidence HTTP/1.1
Authorization: Bearer jbx_dev_…
Content-Type: image/jpeg
Content-Length: 48213
X-Alarm-Reason: GUNCANG
X-Capture-Id: 01JDX4A1B2C3D4E5F6G7H8J9K0
X-Photo-Sequence: 2
X-Captured-At: 2026-11-30T10:00:03Z

<JPEG bytes>
```

| Header | Required | Rule |
|---|---|---|
| `X-Alarm-Reason` | yes | `PINTU` (door forced), `GUNCANG` (shock), or `AKSES` (third failed access): the reason the ESP32 sent over UART, upper case only. Stored as `door_forced`, `shock`, or `access_failed` |
| `X-Capture-Id` | yes | 1 to 64 characters from `0-9 A-Z a-z . _ : -`. One id per alarm, shared by that alarm's photos. The firmware should use a ULID; it must stay unique across reboots and reflashes, because a photo with an id and sequence the camera already sent is ignored |
| `X-Photo-Sequence` | yes | `1`, `2`, or `3`: the photo's number within the alarm |
| `X-Captured-At` | no | The camera's time after NTP, in the same format as `occurred_at` on events: ISO 8601 with `Z` or `±hh:mm`, at most 40 characters. A malformed value gets `422` at step 1 below; one in the right format that is not a real date (such as month 13) gets `422` right after the device key check (`fields.x-captured-at`). Like an event, a time more than 5 min ahead of the server or before `2026-01-01T00:00:00Z` is not refused: the photo is stored with `captured_at` `null` |

Checks, in this order:

| Step | Answer | When |
|---|---|---|
| 1. Headers | `422 validation_failed`, `fields` naming the header | A missing or invalid `X-Alarm-Reason`, `X-Capture-Id`, or `X-Photo-Sequence`, or a malformed `X-Captured-At`. Runs before the device key check, like the body schema on the other device routes, and reveals only the header shape |
| 2. Device key | `401`, `429`, `403` | The device guard above: the token, the per-IP failure limit and the per-board request limit, then `403` for the ESP32 Controller's key |
| 3. Media type | `415 unsupported_media_type` | `Content-Type` is not `image/jpeg` |
| 4. Size | `413 payload_too_large` | More than 300 KB (307,200 bytes), decided from `Content-Length` when it is sent and otherwise while reading, which stops as soon as the limit is passed. Exactly 300 KB is accepted |
| 5. Empty body | `400 invalid_body` | No body, or an empty one |
| 6. Content | `422 validation_failed`, `fields.photo` ("Send one complete JPEG photo.") | Not one complete JPEG: the bytes must start with the JPEG start marker, end with the end marker, and reach a baseline or progressive frame header through well-formed marker segments, with a width and height from 1 to 4096 px. The image is not decoded, and `Content-Type` alone is never trusted |
| 7. Photo quota | `429 rate_limited` with `Retry-After` | More than 60 photos in an hour from this camera (3 per alarm leaves room for 20 alarms). Counted in the API process like the other limits, so a restart clears it; a repeat counts too |
| 8. Disk space | `503 storage_unavailable` ("The photo cannot be stored right now.") | Less than 1 GB free on the disk that holds `EVIDENCE_DIR`, or the file cannot be written. The message never names a path |

Unlike the JSON device routes, the body is read only after the device key check, so a client without a valid key never makes the API read a photo. Bun's 1 MB request limit (section 10) still applies before the application.

It returns `204` with no body, both for a new photo and for a repeat (same camera, `X-Capture-Id`, and `X-Photo-Sequence`), so a retry never looks like a failure.

Effects (`apps/api/src/services/evidence.ts`):

- The server makes the file name; nothing the board sends is used in it. The file is stored under `EVIDENCE_DIR` at `<yyyy>/<mm>/<uuid>.jpg`, where `<yyyy>/<mm>` is the UTC month of the server's `received_at` and `<uuid>` is the row id (`database.md` section 2.7). It is first written to `.incoming/<uuid>.part`, flushed to disk, and then renamed into place, with mode `0600`; new folders get mode `0700`.
- One `evidence_photos` row stores the camera, the reason, `capture_id`, `sequence`, the storage key, the size, the SHA-256, the width and height from the frame header, `captured_at` (or `null`), and `received_at`. The file is in place before the row commits and is removed again when the transaction fails or the photo is a repeat, so a file always has a row.
- A repeat stores nothing and queues nothing; of parallel repeats only one is stored (unique index, the insert skips duplicates).
- **Link to the alarm**, both ways, on the server clock (`received_at`):
  - A new photo links to the latest alarm of its reason's code (`PINTU` → `alarm.door_forced`, `GUNCANG` → `alarm.shock`, `AKSES` → `alarm.access_failed`) from the same SmartSafe, received in the 60 s before the photo, that still has fewer than 3 photos. The candidate alarms are locked first, so parallel uploads never give one alarm more than 3.
  - A new alarm with one of those three codes (section 4.2.1) links the unlinked photos of its reason received in the 60 s before it, at most 3, newest first. This covers a photo that arrives before its alarm.
  - Otherwise the photo stays unlinked (`event_id` `null`).
- **Telegram**: in the same transaction the photo is queued as a photo delivery (section 7.4) under the category of its reason, `door_forced` → `alarm.door_forced`, `shock` → `motion.unexpected`, `access_failed` → `access.denied`, whether it was linked or not. Whether it is queued follows the Telegram settings and the routing of that category; the photo is stored either way. The alarm's own text message is queued separately by the events route. The time in the caption is `captured_at` when stored, otherwise `received_at`.
- Rows and files are deleted 90 days after `received_at` by the cleanup job (`database.md` section 2.7).

**Firmware retry rule for photos** (for JB-008), the same classes as for events:

| Answer | Firmware action |
|---|---|
| `204` | Stored, or stored before: go on with the next photo. |
| `400`, `413`, `415`, `422` | This photo can never be accepted as sent: drop it. |
| `401`, `429`, `5xx` (including `503 storage_unavailable`), network error or timeout | Keep it and retry with a growing delay, with the same `X-Capture-Id` and `X-Photo-Sequence`, so a copy that did arrive is ignored; after `429`, wait at least `Retry-After`. |
| `403` | Wrong board key: the camera was flashed with the ESP32 Controller's key. Retrying does not help until it is flashed with the ESP32-CAM's key. |

The camera has no SD card (`device-communication.md` section 6), so a photo waiting for a retry lives only in its memory. A photo that arrives more than 60 s after its alarm is still stored and sent to Telegram, but it is not linked to the alarm, and the server may already have raised `camera.upload_failed` for that alarm (below).

### Photo upload failure messages (implemented)

The ESP32-CAM does not report a failed upload; the server detects it (decided by the project owner on 30 Nov 2026, ticket JB-005):

- A new `alarm.door_forced`, `alarm.shock`, or `alarm.access_failed` event is stored with `device_events.evidence_due_at` = its `received_at` + 60 s (`database.md` section 2.5). A photo that links to it clears the column.
- A check in the API process (`EvidenceMonitor`, every 15 s next to the Offline sweep, at most 50 alarms per run) claims each alarm whose `evidence_due_at` has passed by clearing the column with a conditional update, so a second API process or a photo committing at the same moment cannot cause a second report. It first links the unlinked photos of the alarm's reason received from 60 s before to 60 s after the alarm, which catches a photo stored at the same moment as its alarm; if one links, nothing is raised.
- Otherwise, and only if the SmartSafe's ESP32-CAM has an active Device Key, it stores a `camera.upload_failed` server event row (Warning) on the ESP32-CAM, with `occurred_at` = the due time and `received_at` = the time of the check, and queues one `camera.upload_failed` message (category default Off) with the detail `No photo arrived from the ESP32-CAM within 60 s of the alarm.` Without an active camera key no photo is expected and nothing is raised.
- Each alarm is checked once. Unlike the Offline sweep the check has no startup grace, so an alarm that became due while the API was down is checked on its first run.
- Whether the message reaches Telegram follows the Telegram settings and the routing of `camera.upload_failed`; the event row is stored either way. Device Diagnostics reads the newest one (section 8.1).

### 4.2.3 Device config: the Safe PIN (implemented)

`GET /api/v1/device/config`, ESP32 Controller only; the ESP32-CAM gets `403 forbidden`. Decided by the project owner and implemented on 1 Dec 2026 (ticket JB-006, `apps/api/src/services/safe-pin.ts` and `apps/api/src/lib/safe-pin.ts`). It takes no body, changes nothing, and goes through the device guard (section 4) like every device route, with its `401`, `429`, and `403` answers and `Cache-Control: no-store`.

It returns `200`:

```json
{
  "config_version": 2,
  "pin_mode": "custom",
  "safe_pin": {
    "algorithm": "sha256",
    "salt": "000102030405060708090a0b0c0d0e0f",
    "hash": "b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d"
  }
}
```

While the Master has never saved a PIN: `{ "config_version": 0, "pin_mode": "firmware_default", "safe_pin": null }`, and the safe keeps the PIN from its firmware.

After the Master resets the PIN (JB-013, 3 Dec 2026, section 8.4): `{ "config_version": N, "pin_mode": "firmware_default", "safe_pin": null }` with a new, higher `config_version`. The verifier is deleted on the server, so it can never be sent again.

- `pin_mode` (JB-013): `custom` means use `safe_pin`; `firmware_default` means use the firmware PIN. It is the **only** signal to go back to the firmware PIN.

- `config_version`: the same number the heartbeat answer gives the ESP32 Controller (section 4.1).
- `algorithm`: always `sha256` today (enum `safe_pin_algorithm`, `database.md` section 2.12).
- `salt`: 16 random bytes as 32 lowercase hex characters, new on every save, so saving the same PIN again gives a different `salt` and `hash`.
- `hash`: SHA-256 of the 16 salt **bytes** followed by the 6 PIN digits as ASCII (`'1'` is `0x31`), as 64 lowercase hex characters.
- The PIN digits are never in this response, in any other response, in a log, or in an audit entry. The server never answers "open": the ESP32 checks every entry itself.

| Status | `error.code` | Meaning |
|---|---|---|
| `401` | `unauthenticated` | Any token failure (section 4) |
| `403` | `forbidden` | The ESP32-CAM's key |
| `429` | `rate_limited` | The device guard's limits (section 4) |
| `503` | `config_unavailable` | "The configuration is not available.": the stored PIN data cannot be opened with the API's current `NOTIFICATION_SECRET_KEY` (the key was replaced since the save, or the row was altered). The API logs one line saying the PIN must be saved again, with no value in it. The heartbeat and the status page keep working, because they need no decryption. The Master saving the PIN again ends it (`database.md` section 2.12). |

The sync, end to end (`device-communication.md` section 4.2):

1. The Master saves a PIN, or resets it to the firmware PIN (section 8.4); the config version becomes N.
2. The ESP32 Controller's next heartbeat answer says `config_version` N. When N differs from the version it holds, it calls `GET /api/v1/device/config`.
3. With `pin_mode` `custom` it stores `salt`, `hash`, and the `config_version` from that response in its flash (NVS). With `pin_mode` `firmware_default` it erases the stored PIN data, uses its firmware PIN, and stores only that `config_version`.
4. Its later heartbeats send `applied_config_version` N, and the status shows the PIN as applied (section 8.1).

**Firmware notes** (for JB-008, decided by the project owner on 1 Dec 2026):

- Build the bytes exactly: decode the hex `salt` to its 16 bytes, then SHA-256 (mbedtls) over those 16 bytes followed by the 6 entered digits as ASCII characters. Do not hash the hex text of the salt. Test vector: salt `000102030405060708090a0b0c0d0e0f` and PIN `123412` give `b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d`.
- Compare the computed hash with the stored one in constant time: go through all 32 bytes (for example by OR-ing the XOR of each pair) instead of `memcmp` or `strcmp`, which stop at the first difference.
- Send `applied_config_version` in every heartbeat: the version of the PIN data the board holds, `0` while it holds none (firmware default PIN).
- Report the `config_version` that came in the config response, not the one from the heartbeat answer; a new save can happen between the two requests.
- Go back to the firmware default PIN **only** when a `200` config response says `"pin_mode": "firmware_default"` (JB-013). Never because of a missing `pin_mode`, `safe_pin: null` alone, a `503`, another error, or a network failure: keep the PIN data the board holds and try again after a later heartbeat. A board that never stored PIN data uses the firmware default.
- Never print PIN digits over Serial, not even while debugging.
- Turn on flash encryption and NVS encryption on the ESP32 if possible, because the stored verifier is enough to find the PIN (below).

**What the verifier protects, honestly.** A 6-digit PIN of digits 1–4 has 4,096 combinations. Whoever holds a verifier (the ESP32's flash, a database dump together with `NOTIFICATION_SECRET_KEY`, or the ESP32 Controller's Device Key, which can call this route) can try them all in well under a second. The salt and the hash do not stop that. The real controls are: the server never stores the PIN in plain text; the verifier goes only to the ESP32 Controller's key over TLS; a valid RFID card is needed before the PIN; and the third failed access raises the alarm (`architecture.md` section 6.1).

## 4.3 Profile and account-security operations (implemented)

These operations support the accepted Settings / Profile (Account) handoff.

| Method | Endpoint | Purpose | Important safeguards / policy |
|---|---|---|---|
| `GET` | `/api/v1/profile` | Read the authenticated user's own profile for the Settings form | Return only safe profile fields; derive user identity from the validated session |
| `PATCH` | `/api/v1/profile` | Update the authenticated user's name | Master only; validate name; email is read-only until a verification flow exists; never accept user ID/role as authority from the client |
| `POST` | `/api/v1/profile/change-password` | Change the authenticated user's password | Master and Member; require current or temporary password, validate new password (12 to 128 characters) and confirmation, hash with Argon2id; revoke all other sessions of that user and keep the current one; cancel any open recovery code or grant |

`GET` and `PATCH /api/v1/profile` return `{ id, name, email, role }`. `PATCH` takes `{ name }` and ignores any other field.

`POST /api/v1/profile/change-password` takes `{ current_password, new_password, confirm_password }` and returns `204`. It is the only profile route open to a session with `must_change_password`.

Profile routes also return the session errors in section 5.3. `PATCH` returns `403 forbidden` for a Member.

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `temporary_password_expired` | The session outlived its temporary password |
| `422` | `validation_failed` | `fields` names `current_password`, `new_password`, or `confirm_password`. The new password must differ from the current one |
| `429` | `rate_limited` | More than 5 attempts in 15 minutes for this user, with `Retry-After` |

The accepted Account Settings reference includes profile information, Manage accounts, and Account security. The visual handoff is `docs/design/handoffs/settings-account-design-handoff.md`. The Settings UI uses these endpoints.

## 5. Authentication and password recovery (implemented)

The authentication architecture is **CONFIRMED**. Login, logout, and `/auth/me` are implemented as described in section 5.3, and password recovery as described in section 5.4.

### 5.1 Confirmed authentication model

| Client | Transport | Client storage | Server authority |
|---|---|---|---|
| Web (React + Vite) | HTTPS + HttpOnly Cookie | Browser-managed cookie; JavaScript cannot read HttpOnly cookie | PostgreSQL-backed server-side session |
| Mobile (Expo (React Native)) | HTTPS + `Authorization: Bearer <opaque-token>` | Platform secure storage backed by Android Keystore / iOS Keychain | Same PostgreSQL-backed server-side session |

- Use cryptographically secure random opaque tokens, not JWT by default.
- Store only token hashes in `sessions`.
- Check expiry, revocation, and user active status for every protected request.
- Web cookie uses `HttpOnly`, `Secure` in production, `SameSite=Lax`, host-only scope, and `Path=/api`.
- Cookie-authenticated state-changing requests require a session-bound CSRF token in a request header (`X-CSRF-Token`). The token is issued with the login and `GET /api/v1/auth/me` responses.
- Web and API share one origin, so the web client needs no CORS. If a cross-origin client is added later, use an explicit allowlist.
- Mobile token must not be stored in ordinary AsyncStorage, localStorage, URLs, or logs.
- Logout revokes the current server-side session and clears the corresponding client credential.
- Sessions last 7 days, or 30 days with Remember me, with no idle timeout. Concurrent sessions are allowed.
- Token rotation remains TBD.
- While `must_change_password` is true, only `GET /api/v1/auth/me`, `POST /api/v1/profile/change-password`, and `POST /api/v1/auth/logout` are available. Other protected routes return `403`.

### 5.2 Route summary

| Method | Endpoint | Purpose | Important safeguards |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Authenticate a user and create a session | Body includes `client_type` (`web`, `android`, `ios`; omitted means `web`) and Remember me; validate credentials, rate-limit, create server-side session; web response sets HttpOnly cookie; mobile response returns opaque token; response reports `must_change_password` |
| `POST` | `/api/v1/auth/logout` | Revoke the current session | Identify current session via cookie or Bearer token; apply CSRF protection for cookie-authenticated requests |
| `GET` | `/api/v1/auth/me` | Return current session state | Return identity, role, `must_change_password`, and the CSRF token for web sessions; profile form data comes from `/api/v1/profile` |
| `POST` | `/api/v1/auth/password-recovery/request-code` | Request a recovery code | Backend sends through Resend from `no-reply@malp.web.id`; code expires after 10 minutes; 60-second resend cooldown; 5 requests per hour, per email and per IP; enumeration-safe `202` response |
| `POST` | `/api/v1/auth/password-recovery/verify-code` | Verify the six-digit code | 5 attempts per code, 10-minute expiry, one-time use; success returns a short-lived, one-time recovery grant; the challenge is found through the email |
| `POST` | `/api/v1/auth/password-recovery/reset` | Set a new password after successful verification | Called from the new-password overlay on `/forgot-password` with the recovery grant; revokes all sessions of that user, invalidates the grant and challenge, creates no session; the client then redirects to `/login` |

The Login screen's `Remember me` selects the 30-day server-side session, and the mobile app always sends `remember_me: true`; it must not be implemented as storing credentials or a raw token in browser storage.

The Forgot Password UI combines the six-digit code input and `Send verification code` action in one visual field/container. That layout does not imply that the send action is part of the code input payload. Name, email, and code are sent to their appropriate separate operations.

Recovery sends nothing when the name does not match or the account still has a temporary password, including after it expires. The response is the same in those cases. Do not reveal whether an email is registered through visibly different recovery-request responses. Never log or return the code. Do not consider recovery complete until the user can securely set a new password and the recovery grant/challenge is invalidated appropriately.

### 5.3 Implemented session routes

`POST /api/v1/auth/login` accepts only `Content-Type: application/json`:

```json
{ "email": "you@example.com", "password": "...", "remember_me": false, "client_type": "web" }
```

`remember_me` and `client_type` are optional. The response is the same for every client, with one credential field that depends on the transport:

```json
{
  "user": { "id": "...", "name": "...", "email": "you@example.com", "role": "master" },
  "must_change_password": false,
  "session": { "expires_at": "2026-11-09T10:53:40.597Z" },
  "csrf_token": "..."
}
```

- `web` sets the HttpOnly cookie `smartsafe_session` and returns `csrf_token`. The body never carries the session token.
- `android` and `ios` return `token` instead of `csrf_token` and set no cookie.
- `GET /api/v1/auth/me` returns the same shape. It includes `csrf_token` for cookie sessions and never returns `token`.
- `POST /api/v1/auth/logout` returns `204`. Cookie sessions must send `X-CSRF-Token`.
- These responses use `Cache-Control: no-store`.
- `Authorization` takes priority over the cookie. A malformed `Authorization` header returns `401` and does not fall back to the cookie.

| Status | `error.code` | Meaning |
|---|---|---|
| `400` | `invalid_body` | Body is not valid JSON |
| `401` | `invalid_credentials` | Wrong password, unknown email, deactivated account, or expired temporary password |
| `401` | `unauthenticated` | Credential is missing, invalid, expired, or revoked |
| `403` | `csrf_failed` | Cookie request without a valid CSRF token |
| `403` | `password_change_required` | The session must replace its temporary password first |
| `415` | `unsupported_media_type` | Login body was not sent as `application/json` |
| `422` | `validation_failed` | A field is missing or out of bounds |
| `429` | `rate_limited` | Too many login attempts; `Retry-After` gives the wait in seconds |

### 5.4 Implemented password recovery routes

All three routes accept only `Content-Type: application/json`, need no session, and use `Cache-Control: no-store`.

| Route | Body | Success |
|---|---|---|
| `request-code` | `{ name, email }` | `202` with `{ "resend_after_seconds": 60 }`, whether or not an email was sent |
| `verify-code` | `{ email, code }` | `200` with `{ "recovery_grant": "..." }`. No session is created |
| `reset` | `{ recovery_grant, new_password, confirm_password }` | `204`. All sessions of that user are revoked and none is created |

| Status | `error.code` | Meaning |
|---|---|---|
| `422` | `validation_failed` | A field is malformed, the password breaks the policy, or the confirmation differs |
| `422` | `invalid_code` | The code is wrong, expired, or out of attempts, or the email is unknown. The causes are not distinguished |
| `422` | `invalid_grant` | The grant is expired, used, unknown, or its account was deactivated |
| `429` | `rate_limited` | A limit was reached, with `Retry-After` in seconds |

## 6. Master/member account management (implemented)

### 6.1 Confirmed account rules

| Area | Decision |
|---|---|
| Master cardinality | Exactly one Master account per SmartSafe installation/workspace |
| Member provisioning | Master creates Member with a temporary password |
| First login | Member must change temporary password before normal application use |
| Member permissions | Read-only |
| Member removal | Soft delete / deactivate; preserve required history |
| Master protection | Sole Master cannot be removed through account management |
| Master bootstrap | One-time protected CLI command |
| Temporary password | Generated by the server, returned once in the create response, expires after 24 hours |
| Email | Unique among active accounts; a deactivated account's email can be used again |

Do not create a public Master-registration endpoint. Do not log generated passwords or expose them after the create response.

### 6.2 Routes

| Method | Endpoint | Purpose | Authorization requirement |
|---|---|---|---|
| `GET` | `/api/v1/accounts` | List accounts | Master only unless a later product decision defines a narrower Member view |
| `POST` | `/api/v1/accounts` | Create Member account | Master only; backend assigns `member` role and temporary-password/first-login policy; the response carries the temporary password once and must not be cached |
| `DELETE` | `/api/v1/accounts/{accountId}` | Deactivate Member account | Master only; reject Master target, self-target, inactive/invalid target as appropriate; perform soft delete/deactivation |

- Never accept a client-supplied role as authority to create a Master.
- Member must not create, remove, or modify other accounts.
- Backend authorization is mandatory; hiding controls in the UI is not sufficient.
- Deactivated accounts cannot authenticate.
- Preserve historical ownership and audit references; do not hard-delete records as part of normal Member removal.
- Enforce email uniqueness among active accounts at the database and service layers. A duplicate active email returns `409`.

`GET /api/v1/accounts` returns `{ accounts: [...] }` with active accounts only, Master first. Each account has `id`, `name`, `email`, `role`, `must_change_password`, `temp_password_expires_at`, and `created_at`.

`POST /api/v1/accounts` takes `{ name, email }` and returns `201` with `{ account, temporary_password }`. A `role` in the body is ignored. The temporary password appears only in this response, which uses `Cache-Control: no-store`.

`DELETE /api/v1/accounts/{accountId}` returns `204`.

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `forbidden` | The caller is not the Master |
| `403` | `master_protected` | The target is the Master, including the caller itself |
| `404` | `not_found` | The target is unknown or already deactivated |
| `409` | `email_taken` | The email belongs to an active account |
| `422` | `validation_failed` | Invalid `name`, `email`, or malformed `accountId` |

## 7. Notification settings and delivery

Decided by the project owner on 7 Nov 2026 and implemented in `apps/api/src/routes/notifications.ts`. There is **one Telegram bot and one Telegram group**; Discord and multiple destinations are out of scope. Storage is described in `database.md` sections 2.8 to 2.10.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/v1/settings/notifications` | Telegram configuration status and routing | Master |
| `PUT` | `/api/v1/settings/notifications/destinations/telegram` | Save the Bot Token, group chat ID, and global switch | Master |
| `POST` | `/api/v1/settings/notifications/destinations/telegram/test` | Send a test message now and return its result | Master |
| `PUT` | `/api/v1/settings/notifications/routing` | Turn Telegram delivery on or off per event category | Master |
| `GET` | `/api/v1/settings/notifications/deliveries` | Delivery summary and history | Master and Member |

All responses use `Cache-Control: no-store`. A Member gets `403 forbidden` from the Master routes. Messages to Telegram are sent only by the API; the browser never receives the Bot Token.

### 7.1 Telegram configuration

`GET /api/v1/settings/notifications` returns:

```json
{
  "telegram": {
    "configured": true,
    "enabled": true,
    "token_readable": true,
    "bot_token_hint": "AbCd",
    "bot_username": "smartsafe_bot",
    "chat_id": "-1001234567890",
    "updated_at": "2026-11-07T08:00:00.000Z",
    "last_test": { "id": "…", "category": "test", "status": "delivered", "error_code": null, "sent_at": "2026-11-07T08:01:00.000Z" }
  },
  "routes": [
    { "category": "motion.unexpected", "telegram_enabled": true }
  ]
}
```

- Before the first save, `configured`, `enabled`, and `token_readable` are `false`, and the other `telegram` fields are `null`.
- `bot_token_hint` is the last 4 characters of the token, shown as `••••AbCd`. The full token is never returned.
- `token_readable` is `false` when the stored token was sealed with a different `NOTIFICATION_SECRET_KEY`. Nothing is sent until the Master saves the token again.
- `last_test` is the newest test message still in the delivery history, or `null`.
- `routes` always lists the seven categories in `database.md` section 2.9, in that order.

`PUT /api/v1/settings/notifications/destinations/telegram` takes:

```json
{ "bot_token": "123456789:AA…", "chat_id": "-1001234567890", "enabled": true }
```

- `bot_token` is optional once a readable token is saved: leave it out to keep the current token. It is required on the first save and when the stored token is unreadable.
- Format checks: `bot_token` is `<5 to 15 digits>:<30 to 60 letters, digits, _ or ->`; `chat_id` is a whole number, optionally negative, of up to 20 digits.
- A new token is checked with Telegram `getMe` before it is saved. The chat ID is not checked here; Test Telegram does that.
- Returns `200` with `{ "telegram": … }` as above.

`POST /api/v1/settings/notifications/destinations/telegram/test` sends one message straight away, without retries, records it in the history with category `test`, and returns `200` with `{ "delivery": … }` (fields as in section 7.3). A failed send is still `200`, with `status: "failed"` and an `error_code`. It works while the global switch is off, so the Master can test before turning it on. Limited to 5 per Master per 10 minutes.

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `forbidden` | The caller is not the Master |
| `409` | `telegram_not_configured` | Test requested before a configuration is saved |
| `409` | `telegram_token_unreadable` | Test requested while the stored token is unreadable |
| `422` | `validation_failed` | Bad format, missing `bot_token`, or Telegram rejected the token (`fields.bot_token`) |
| `429` | `rate_limited` | Too many test messages; `Retry-After` says when to try again |
| `502` | `telegram_unavailable` | Telegram could not be reached to check a new token. Nothing was saved |

### 7.2 Routing

`PUT /api/v1/settings/notifications/routing` takes `{ "routes": [{ "category": "door.state_changed", "telegram_enabled": true }] }` with 1 to 7 entries (the limit follows the catalogue length), each category once, and returns `200` with the full `{ "routes": [...] }`. An unknown or repeated category is `422 validation_failed`. Routing decides whether a category is sent to the group; it never changes the fixed alarm rules.

### 7.3 Delivery history

`GET /api/v1/settings/notifications/deliveries?limit=20&cursor=…` returns:

```json
{
  "summary": { "since": "2026-11-06T08:00:00.000Z", "sent": 24, "delivered": 23, "failed": 1 },
  "deliveries": [
    { "id": "…", "category": "motion.unexpected", "status": "delivered", "error_code": null, "sent_at": "2026-11-07T07:32:00.000Z" }
  ],
  "next_cursor": "…"
}
```

- `summary` covers the last 24 hours. `sent` counts every queued message, including pending and failed ones.
- `deliveries` is newest first. `limit` is 1 to 50 (default 20). Pass `next_cursor` back as `cursor` for the next page; it is `null` on the last page. The card asks for 4 rows and the full-history modal pages by 20 with Load more. A malformed cursor is `422 validation_failed`.
- `status` is `pending` (shown as Sending), `delivered`, or `failed`. **Delivered** means Telegram accepted the message, or the alarm photo (`sendPhoto`, section 7.4), into the group, not that anyone read it.
- Each row carries only these fields. The Bot Token, chat ID, message text, photo, and raw Telegram errors never appear. A photo delivery is listed under its category like a text message; the response does not say which rows are photos, and the summary counts both.

`error_code` values:

| Code | Meaning | Retried |
|---|---|---|
| `timeout` | Telegram did not answer within 10 seconds (30 seconds for a photo) | Yes |
| `network_error` | Telegram could not be reached | Yes |
| `rate_limited` | Telegram asked to slow down (HTTP 429) | Yes, after its `retry_after` |
| `provider_error` | Telegram returned a server error or an unreadable answer | Yes |
| `token_invalid` | Telegram rejected the Bot Token | No |
| `chat_not_found` | The group chat ID does not exist for this bot | No |
| `bot_forbidden` | The bot is not in the group or was removed | No |
| `bad_request` | Telegram rejected the message for another reason | No |
| `telegram_disabled` | The global switch was turned off before the message was sent | No |
| `not_configured` | The configuration was missing when the message was due | No |
| `token_unreadable` | The stored token could not be decrypted with the current key | No |
| `photo_unavailable` | The photo of a photo delivery is gone: its `evidence_photos` row or its file was deleted, for example by the cleanup (JB-005). Also the code while a disk read error other than a missing file is retried, and after the last retry (1 Dec 2026) | No when the row or file is gone; yes for a disk read error |

### 7.4 Sending

- Event messages are queued in `notification_deliveries` only when the configuration exists, the global switch is on, and the category is routed to Telegram. Besides test messages, the queue receives device events (section 4.2.1), the server's own `device.connectivity`, `environment.threshold`, and `camera.upload_failed` messages (section 4), and alarm photos (section 4.2.2). `enqueueEvent` takes an optional transaction, so each of these messages commits together with its `device_events` or `evidence_photos` row and, for a server event, the state change that caused it.
- A row has a `kind`: `message` (sent with `sendMessage`) or `photo` (sent with `sendPhoto`, `database.md` section 2.10). A photo row points at its photo, and the photo is read from disk only when it is sent. When the photo row or its file is gone by then, the delivery fails as `photo_unavailable` without a retry. When reading the file fails for another reason (a disk read error such as `EACCES` or `EIO`), that counts as one failed attempt and is retried on the same schedule and limit as a retryable Telegram error (below), with `error_code` `photo_unavailable` while it waits; after the last retry the delivery is `failed` with `photo_unavailable`. Only the error name and code are logged, never the path.
- A worker in the API process sends due messages and photos every 5 seconds, one at a time and at least 3 seconds apart. A queued message survives an API restart.
- Retries: the first attempt plus up to 3 retries, after 5 seconds, 30 seconds, and 2 minutes, for the retryable codes above. After that the message is `failed`. Delivery is best effort: a message is not guaranteed to arrive.
- Messages are plain English text (decided 7 Nov 2026):
  - Test: `✅ SmartSafe test message` and `Telegram notifications are working.`
  - Event: `🚨 SmartSafe · <category label>`, an optional short detail line, and the time in WIB, such as `7 Nov 2026, 14:32 WIB`.
  - Photo (JB-005): the JPEG sent with `sendPhoto` as a multipart form (`chat_id`, `caption`, and the file as `photo.jpg`), with the plain-text caption `📷 SmartSafe · <category label> · photo <n>` and the time in WIB on the next line, at most 1024 characters. `<n>` is the photo's `sequence`. The Bot Token is only in the request URL, never in the form, and a failure is reduced to a code before it is stored or logged, as for messages.
  - Messages and captions never contain secrets, RFID identifiers, or PIN digits; the detail lines are listed in section 4.2.1.
- Closed 1 Dec 2026 (JB-005): a disk read error other than a missing file no longer leaves a photo delivery `pending` forever. It counts as an attempt and follows the retry rule above, so the row ends `delivered` or `failed` (`photo_unavailable`).

## 8. Device Connection settings

Route names, error codes, and audit actions were approved by the project owner on 30 Nov 2026 and implemented in ticket JB-002 (`apps/api/src/routes/device-connection.ts`, logic in `apps/api/src/services/device-registry.ts`). The page they serve is `device-communication.md` section 4.3, with the UI handoff in [`settings-device-connection-design-handoff.md`](../design/handoffs/settings-device-connection-design-handoff.md) (Figma node `65:1823`); the web page that uses them is `/settings/device-connection` (ticket JB-011, 1 Dec 2026). Storage is in `database.md` section 2.3.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/v1/settings/device-connection` | Status of the SmartSafe and both boards | Master and Member; the Device Key state only for the Master |
| `POST` | `/api/v1/settings/device-connection/smart-safe` | Register the one SmartSafe | Master |
| `POST` | `/api/v1/settings/device-connection/components/{kind}/key` | Create a board's Device Key | Master, with password |
| `POST` | `/api/v1/settings/device-connection/components/{kind}/key/rotate` | Replace a board's Device Key | Master, with password |
| `POST` | `/api/v1/settings/device-connection/components/{kind}/key/revoke` | Revoke a board's Device Key | Master, with password |
| `PUT` | `/api/v1/settings/device-connection/safe-pin` | Save a new safe PIN (JB-006, section 8.4) | Master, with password |
| `POST` | `/api/v1/settings/device-connection/smart-safe/deregister` | Deregister the SmartSafe (JB-014, section 8.5) | Master, with password and the Device ID |

- `{kind}` is `esp32` (ESP32 Controller) or `esp32_cam` (ESP32-CAM); anything else is `422 validation_failed`.
- These are user routes: they need a session (cookie with `X-CSRF-Token` on `POST` and `PUT`, or a mobile Bearer session token) and return the session errors in section 5.3. A device token is refused with `401`. A Member gets `403 forbidden` from every `POST` and from the `PUT`.
- Successful responses use `Cache-Control: no-store`.
- Each change writes an `account_audit_logs` entry in the same transaction, with the acting Master as actor and target: `device.registered` (metadata `device_id`), `device.key_created`, `device.key_rotated`, `device.key_revoked` (metadata `component`), `device.safe_pin_set` (metadata `config_version`, JB-006), and `device.smartsafe_deregistered` (metadata `device_id`, JB-014). The key and its hash, and the PIN, its salt, and its hash, are never in the entry (`database.md` section 2.1.2).
- Deregister (JB-014, 3 Dec 2026): section 8.5. Registering again gives the next number, for example `JB-SAFE-0002`.

Do not define a Test Connection or Test Sensor operation for this page. The server cannot reach a board: communication is initiated by the device. The heartbeat values and the diagnostics facts come from the device routes in section 4 (JB-003, JB-005 for the photo facts, and JB-006 for the Safe PIN sync). The Safe PIN route is section 8.4; the ESP32 Controller fetches the PIN data through `GET /api/v1/device/config` (section 4.2.3).

### 8.1 Status

`GET /api/v1/settings/device-connection` returns, for the Master:

```json
{
  "smart_safe": {
    "device_id": "JB-SAFE-0001",
    "name": "SmartSafe",
    "registration_status": "active",
    "registered_at": "2026-11-30T08:00:00.000Z",
    "last_sync_at": "2026-11-30T08:10:00.000Z"
  },
  "components": [
    { "kind": "esp32", "status": "online", "last_seen_at": "2026-11-30T08:10:00.000Z", "firmware_version": "1.0.0", "rssi_dbm": -61 },
    { "kind": "esp32_cam", "status": "not_connected", "last_seen_at": null, "firmware_version": null, "rssi_dbm": null }
  ],
  "provisioning": [
    { "kind": "esp32", "key_configured": true, "key_created_at": "2026-11-30T08:05:00.000Z" },
    { "kind": "esp32_cam", "key_configured": false, "key_created_at": null }
  ],
  "diagnostics": {
    "last_telemetry_at": "2026-11-30T08:09:30.000Z",
    "sensors_reporting": true,
    "device_clock_synced": true,
    "last_photo_at": "2026-11-30T07:55:04.000Z",
    "last_photo_failed_at": null,
    "pin_in_sync": true
  },
  "safe_pin": { "status": "applied", "set_at": "2026-12-01T09:00:00.000Z", "applied_at": "2026-12-01T09:00:30.000Z" }
}
```

The `diagnostics` object sits next to `components`; the key order in a real response can differ.

- `provisioning` and `safe_pin` are left out entirely for a Member, so a Member's response carries no Device Key state and no Safe PIN section. `diagnostics` is returned to both.
- Before Register: `{ "smart_safe": null, "components": [], "diagnostics": { … } }`, plus `"provisioning": []` and `"safe_pin": { "status": "not_set", "set_at": null, "applied_at": null }` for the Master.
- `name` is always `SmartSafe`; there is no name field to edit. `device_id` is `JB-SAFE-` and the number padded to 4 digits.
- `registration_status` is `active` while the ESP32 Controller has a key that is not revoked, otherwise `inactive`. It describes registration, not connection.
- `last_sync_at` is the ESP32 Controller's `last_seen_at` (its heartbeat), or `null`. The camera's heartbeat does not change it.
- `components` is always ordered `esp32`, `esp32_cam`. `status` is:
  - `not_connected` (`Belum terhubung` on screen): the board has no active key, or has not sent a heartbeat with its current key since a Revoke (its stored `connectivity` is `not_connected`, `database.md` section 2.3), or has never sent one;
  - `online`: otherwise, when its last heartbeat is at most 90 s old;
  - `offline`: otherwise, when its last heartbeat is older than 90 s.
- Online and Offline are computed from `last_seen_at` on every read, so they can change up to 15 s before the Offline sweep records the transition and queues its message (section 4). After a Rotate the board keeps its state and turns Offline 90 s after its last heartbeat; after a Revoke followed by a new key it stays `not_connected` until the first heartbeat with the new key.
- `last_seen_at`, `firmware_version`, and `rssi_dbm` are returned as stored even when `status` is `not_connected`, for example after a Revoke; the UI shows them as `—` in that state. They are filled by the heartbeat (section 4.1).
- `diagnostics` holds raw facts for the Device Diagnostics checks (`device-communication.md` section 4.3): three from the latest telemetry reading (section 4.2), two about photos (section 4.2.2, JB-005), and one about the Safe PIN (JB-006). The web page (JB-011) turns them into OK, Warning, or No data; the API sends no sensor values here:
  - `last_telemetry_at`: the latest reading's `received_at`, or `null` when none has arrived. A reading older than 3 min is Stale.
  - `sensors_reporting`: `true` when that reading has both `temperature_c` and `humidity_pct`, `false` when either is `null`.
  - `device_clock_synced`: `true` when that reading carried `occurred_at` (device time after NTP), `false` when it did not.
  - Both booleans are `null` while no telemetry has arrived.
  - `last_photo_at`: the `received_at` of the newest stored photo, or `null` when none is stored (photos are kept 90 days).
  - `last_photo_failed_at`: the `received_at` of the newest `camera.upload_failed` event (events are kept 365 days), or `null`.
  - For the "Last photo upload" check the newer of the two is the last result (a photo reads as OK, a failure as Warning, per the handoff table), and both `null` is No data; the web mapping itself is JB-011.
  - `pin_in_sync` (JB-006): `true` when the version the ESP32 Controller last reported in `applied_config_version` equals the latest saved Safe PIN version, `false` when it differs or the board has reported none, and `null` (No data) while the Master has never saved a PIN. A Member gets it too, although the Safe PIN section is Master only.
- `safe_pin` (Master only, JB-006) feeds the Safe PIN section (`device-communication.md` section 4.3):
  - `status` `not_set` (`Belum ada PIN baru`): the Master has never saved a PIN, so the safe uses its firmware PIN; `set_at` and `applied_at` are `null`.
  - `status` `pending` (`Menunggu brankas`): a PIN is saved but the ESP32 Controller has not reported its version yet; `set_at` is the save time, `applied_at` is `null`.
  - `status` `applied` (`Sudah diterapkan`): the ESP32 Controller reported the latest version; `applied_at` is the server time of the first heartbeat that reported it (`device_components.config_applied_at`).
  - A new save, a board that reports another version (for example `0` after a reflash), or a Revoke of the ESP32 Controller's key (which clears the stored version) puts it back to `pending`. A Rotate keeps the stored version.
  - While `pending`, the response does not say which PIN the safe uses meanwhile: the firmware PIN if it never applied one, otherwise the previous saved PIN.

### 8.2 Register

`POST /api/v1/settings/device-connection/smart-safe` takes no body and asks for no password. It creates the SmartSafe with both board rows, takes the Device ID from the database sequence, writes `device.registered`, and returns `201` with the Master's status body above (both boards `not_connected`, no keys, every `diagnostics` field `null`, `safe_pin` `not_set`).

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `forbidden` | The caller is not the Master |
| `409` | `already_registered` | A registered SmartSafe exists, including when a parallel Register won |

A deregistered SmartSafe does not count (section 8.5): Register then creates a new SmartSafe with new board rows and the next number, never a reused one. A Register that loses a race may still consume a sequence number, so numbers can have gaps.

### 8.3 Device Keys

All three take `{ "current_password": "…" }` (1 to 128 characters). The password is checked first, before the SmartSafe or the key is looked at.

- **Create** returns `201` and **Rotate** returns `200`, both with the raw key once:

  ```json
  { "key": { "kind": "esp32", "device_key": "jbx_dev_…", "created_at": "2026-11-30T08:05:00.000Z" } }
  ```

  Only its SHA-256 hash is stored, and no other response returns it again.
- **Rotate** revokes the active key and creates the new one in one transaction, so the board never has two keys. The old key is refused from its next request; the board reads as Offline once its last heartbeat is older than 90 s, until it is flashed with the new key.
- **Revoke** returns `204`. The board is refused from its next request and reads as `not_connected`; revoking the ESP32 Controller's key also makes the SmartSafe `inactive`. Revoke also resets the board's stored `connectivity` to `not_connected`, so a board that was Offline sends no "back online" message when it returns with a new key.
- Replacing a board is Revoke, then Create.

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `forbidden` | The caller is not the Master |
| `409` | `not_registered` | No SmartSafe is registered yet |
| `409` | `key_exists` | Create on a board that already has an active key, including when a parallel Create won |
| `409` | `no_active_key` | Rotate or Revoke on a board without an active key |
| `422` | `validation_failed` | Unknown `{kind}`, a missing or empty `current_password`, or a wrong password (`fields.current_password`: "The current password is incorrect.") |
| `429` | `rate_limited` | 5 password attempts per Master per 15 minutes across the three routes and the Safe PIN route (section 8.4), with `Retry-After`. A correct password refunds its attempt, so only wrong ones add up. The counter lives in the API process; a restart clears it |

### 8.4 Safe PIN

`PUT /api/v1/settings/device-connection/safe-pin`, Master only, with the Master's password. Decided by the project owner on 1 Dec 2026 and implemented in ticket JB-006 (route in `apps/api/src/routes/device-connection.ts`, logic in `apps/api/src/services/safe-pin.ts` and `apps/api/src/lib/safe-pin.ts`, storage in `database.md` section 2.12).

```json
{ "pin": "432143", "confirm_pin": "432143", "current_password": "…" }
```

- `pin` and `confirm_pin`: strings of exactly 6 digits, each `1` to `4` (the buttons B1–B4, pattern `^[1-4]{6}$`). Both must match the pattern; a number instead of a string, a space, a `0` or `5`–`9`, a letter, or another length is refused.
- `current_password`: 1 to 128 characters.

Checks, in this order:

1. Body schema: `422 validation_failed` with `fields.pin`, `fields.confirm_pin`, or `fields.current_password`. Like every schema check it runs before the session check (section 2.1). The field messages name the rule and never repeat the submitted value.
2. Session errors (section 5.3), including `403 csrf_failed` without the CSRF token on a cookie session; a Member gets `403 forbidden`.
3. `confirm_pin` differs from `pin`: `422 validation_failed` with `fields.confirm_pin` "The PINs do not match.". The password is not checked, so a mismatch never counts toward the password limit.
4. Password limit: `429 rate_limited` with `Retry-After`, the same counter as the Device Key routes (5 wrong passwords per Master per 15 minutes; a correct password refunds its attempt; section 8.3).
5. Wrong password: `422 validation_failed` with `fields.current_password` "The current password is incorrect.".
6. No SmartSafe registered: `409 not_registered`.

On success, in one transaction:

- A new random 16-byte salt and the verifier SHA-256(salt bytes ‖ 6 ASCII digits) are made (section 4.2.3). Only the salt and the hash are stored, sealed with the secret box under `NOTIFICATION_SECRET_KEY` for the purpose `safe-pin-verifier`; the PIN itself is never stored.
- The config version becomes `1` for the first PIN and goes up by one on every later save, including a save of the same PIN. Parallel saves each get their own version.
- An `account_audit_logs` entry `device.safe_pin_set` with the Master as actor and target and only `{ "config_version": N }` as metadata.

It returns `200` with `Cache-Control: no-store` and the Safe PIN status (section 8.1), normally `pending`:

```json
{ "safe_pin": { "status": "pending", "mode": "custom", "set_at": "2026-12-01T09:00:00.000Z", "applied_at": null } }
```

`mode` (JB-013) is `custom` after a save, `firmware_default` after a reset, and `null` while no PIN was ever saved.

The PIN is never shown again: no response returns it, its salt, or its hash to a user.

**Reset to the firmware PIN (JB-013, decided 3 Dec 2026).** `POST /api/v1/settings/device-connection/safe-pin/reset`, Master only, body `{ "current_password": "…" }`:

- The checks are the same as for a save, in the same order: schema, session and CSRF, the shared password limit, wrong password (`422`), and `409 not_registered`.
- `409 safe_pin_not_set` when no PIN was set from the web, or when the last change was already a reset.
- On success, in one transaction:
  - the verifier is deleted;
  - `mode` becomes `firmware_default`;
  - the config version goes up by one;
  - `device.safe_pin_reset` is audited with only `{ "config_version": N }`.
- It returns `200` with the status, normally `pending` with `mode` `firmware_default`.
- "Using the firmware default PIN" shows again only after the ESP32 Controller reports version N (`applied`).
- A later save makes the PIN `custom` again, with the next version.

Replacing `NOTIFICATION_SECRET_KEY` makes the stored PIN data unreadable: `GET /api/v1/device/config` answers `503 config_unavailable` until the Master saves the PIN again, and meanwhile the ESP32 keeps the last PIN it applied (section 4.2.3, `database.md` sections 2.8 and 2.12). The status page still reads `pending` or `applied` from the stored versions.

### 8.5 Deregister

`POST /api/v1/settings/device-connection/smart-safe/deregister` (JB-014, decided 3 Dec 2026) takes `{ "device_id": "JB-SAFE-0001", "current_password": "…" }`. The password is checked first, with the limit of section 8.3; then `device_id` must match the registered SmartSafe (spaces around it and letter case are ignored). In one transaction it:

- sets `smart_safes.deregistered_at`;
- revokes every active Device Key of both boards, so each board gets the common `401` from its next request until it is flashed with a key of a new SmartSafe;
- sets both boards' `connectivity` to `not_connected`;
- writes `device.smartsafe_deregistered` with metadata `device_id`.

Nothing is deleted. The old SmartSafe, its boards and their last heartbeat values, the key history, its Safe PIN row, and all telemetry, events, and evidence photos stay. Afterwards:

- `200` with the Master's status body for no SmartSafe (`smart_safe: null`, every `diagnostics` field `null`, `safe_pin` `not_set`). Device Key, Safe PIN, and deregister actions answer `409 not_registered` until the next Register.
- The status and the dashboard's live values (`overview.smart_safe`, `overview.telemetry`, `telemetry/latest`, and the diagnostics facts) come only from the registered SmartSafe. The history routes (`telemetry/trend`, `events`, `evidence`, the overview's recent events, 24-hour counts, and latest photo) keep showing the old data (section 3).
- The next SmartSafe starts without a web PIN: `GET /api/v1/device/config` answers `{ "config_version": 0, "pin_mode": "firmware_default", "safe_pin": null }`, so a board that held a PIN goes back to its firmware PIN (section 4.2.3).
- No Telegram message is sent.

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `forbidden` / `csrf_failed` | Not the Master, or a cookie request without the CSRF token |
| `409` | `not_registered` | No registered SmartSafe, including when a parallel deregister won |
| `422` | `validation_failed` | `fields.current_password` wrong password, or `fields.device_id` `The Device ID does not match.` |
| `429` | `rate_limited` | 5 wrong passwords in 15 minutes, shared with the Device Key and Safe PIN routes |

## 9. Evidence storage and access

Decided on 25 Nov 2026 (`device-communication.md` section 6): the ESP32-CAM uploads 2–3 JPEG photos per alarm directly to the API with its own device token and the alarm reason; files are stored privately on the VPS for 90 days; Master and Member can view them, only the Master can delete. The upload, storage, linking, and Telegram photos were decided on 30 Nov 2026 and implemented in ticket JB-005 (section 4.2.2, `database.md` section 2.7).

Storage (implemented, `apps/api/src/lib/evidence-store.ts`):

- Files live in the directory named by `EVIDENCE_DIR` in `apps/api/.env`: required, an absolute path, no default, read only by the API server (the CLI and scripts do not need it). The API refuses to start without it, or with the placeholder from `.env.example`. On start it creates the directory with mode `0700` if it is missing, checks that it can write there, and removes half-written `.incoming/*.part` files left by a crash.
- The directory must never be under a path the reverse proxy or the web server serves, and it is backed up together with the database dump (`deployment.md`). The API returns no file path, storage key, or directory in any response or error.
- File key `<yyyy>/<mm>/<uuid>.jpg`, from the UTC month of the server's `received_at` and the row id; never from the client. A key that does not match this pattern, or that would leave the directory, is refused before any file access.
- An upload is refused with `503 storage_unavailable` while less than 1 GB is free on that disk, so photos never fill the disk the database also uses.
- Retention: the cleanup (when the API starts and every 6 hours) deletes photos 90 days after `received_at`, each file first and then its row, and then removes every month folder older than the month before the cutoff's month (retention plus about a month), with any file a crash left in it without a row.

The read, file, and delete routes for the apps are in section 3 (JB-018). Decided on 3 Dec 2026: the API serves a file through an authorized proxy route for a valid session (no signed URLs), the storage key is not returned, and a Master delete needs a confirmation in the UI and is recorded in the audit log. The evidence UI needs metadata such as the evidence ID, the related event where linked, capture and receive time, the alarm reason, and the source camera. There is no per-photo upload status to show: a photo either is stored or never arrived, and a missing photo appears as a `camera.upload_failed` event (section 4.2.2).

Requirement: decide what a file is from its content, never from the client's `Content-Type` or a name. The upload is a raw body without a file name, and the API checks its JPEG structure (section 4.2.2).

Do not expose the photo directory or return storage paths or credentials to the browser as a workaround.

## 10. Error and response contract requirements

Every error from the API uses this shape, except a body over the 1 MB limit, which Bun rejects before the application runs. `fields` appears only for field-level problems and never repeats a submitted value.

```json
{ "error": { "code": "validation_failed", "message": "Check the submitted values.", "fields": { "password": "..." } } }
```

Schema validation failures return `422`, and a malformed body returns `400`. Define consistent behavior for:

- `400`/validation errors — malformed or unsupported input.
- `401` — missing/invalid authentication where applicable. Device routes give one identical `401` body for every token failure (section 4).
- `403` — authenticated actor lacks permission, or a board calls a route meant for the other board (section 4), such as the ESP32-CAM on `GET /api/v1/device/config`.
- `404` — resource not found or not visible under policy.
- `409` — conflict such as account lifecycle constraints, the Device Connection state (`already_registered`, `not_registered`, `key_exists`, `no_active_key`, section 8; `not_registered` also for the Safe PIN, section 8.4), or duplicate/idempotency conflict, where applicable. A repeated device event or photo is not a conflict: it gets `204` (sections 4.2.1 and 4.2.2).
- `413` — `payload_too_large`: a heartbeat, telemetry, or event body over 2 KB (section 4), or a photo over 300 KB (section 4.2.2).
- `415` — `unsupported_media_type`: the request body is not sent as `application/json` on login, recovery, heartbeat, telemetry, and events routes, or not as `image/jpeg` on the evidence route.
- Over 1 MB — refused by Bun, with no JSON error body. In the local test the connection was closed. Set a matching limit on the reverse proxy.
- `422` — semantic validation errors if selected for the final API contract.
- `429` — rate limited, such as repeated recovery-code requests, login attempts, failed device tokens, a board over its request limit, or a camera over 60 photos an hour.
- `503` — `storage_unavailable`: a photo cannot be stored, because less than 1 GB is free or the file cannot be written (section 4.2.2). The message names no path. `config_unavailable`: the stored Safe PIN data cannot be opened with the current `NOTIFICATION_SECRET_KEY` until the Master saves the PIN again (section 4.2.3).
- `5xx`/provider errors — service failure, safely represented without stack trace, token, webhook, or provider secret.

This is a contract-design checklist, not a demand to use every code on every endpoint. The Elysia API should have a consistent safe error shape, field-level validation detail where appropriate, request correlation IDs if available, and idempotency/retry guidance for device ingestion and provider tests.

## 11. Cross-layer acceptance criteria

- [ ] Each endpoint and payload in production is documented and verified against Elysia routes, schemas, handlers, and services.
- [ ] Frontend types/client functions match the actual backend response contract rather than duplicating loosely typed response handling.
- [ ] Device messages are authenticated and schema-validated.
- [ ] Timestamps and event codes are consistent across firmware, database, API, notifications, and UI.
- [ ] Account authorization is enforced server-side; master cannot remove itself through member-removal operations.
- [ ] Password recovery is time-bounded, rate-limited, enumeration-safe, and includes a new-password step after verification.
- [ ] Provider secrets and device secrets never appear in browser responses/logs.
- [ ] Notification route changes do not alter the fixed alarm thresholds/rules.
- [ ] Evidence file uploads are validated, access-controlled, and stored according to an approved retention policy.
- [ ] A prototype/mock state never claims an operation succeeded without a real verified backend result.
