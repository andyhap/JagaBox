# Device Communication (DECIDED)

**Status:** Decided on 25 Nov 2026 by the project owner together with the hardware team. Section 10 lists the few details left for implementation and testing. Implemented so far (ticket JB-002, 30 Nov 2026): the device registry, Device Keys, the device guard with its rate limits, `GET /api/v1/device/whoami`, and the Device Connection settings routes (section 4, `api-contracts.md` sections 4 and 8). Implemented (ticket JB-003, 30 Nov 2026; its migration is applied to the dev, test, and staging databases): the heartbeat and telemetry routes, the Offline sweep with its `device.connectivity` messages, 90-day telemetry retention, and the diagnostics facts in the Device Connection status (sections 3, 4.3, and 5). Implemented (ticket JB-004, 30 Nov 2026; its migration is applied to the local dev and test databases and to staging (1 Dec 2026)): `POST /api/v1/device/events` with `event_id` idempotency, the event-to-category mapping, the server's own events stored as rows, the temperature and humidity notifications, and 365-day event retention (sections 3, 3.1, 5, and 9). Implemented (ticket JB-005, decided 30 Nov 2026, code 1 Dec 2026; its migration is applied to the local dev and test databases and to staging (1 Dec 2026)): `POST /api/v1/device/evidence` for the ESP32-CAM, private photo storage under `EVIDENCE_DIR`, linking photos to their alarm, photos sent to Telegram by the server, the server-side `camera.upload_failed` check, 90-day photo retention, and the photo facts in Device Diagnostics (sections 3, 4.3, and 6). Implemented (ticket JB-006, decided and implemented 1 Dec 2026; its migration is applied to the local dev and test databases, not yet to staging): the Safe PIN sync on the API, with the Master's Safe PIN route, `GET /api/v1/device/config` for the ESP32 Controller, the config version in the heartbeat, the applied version, and the PIN status and diagnostics fact (sections 4.2 and 4.3). Implemented (ticket JB-011, 1 Dec 2026): the Device Connection web page (section 4.3). Not implemented: the firmware side; the ESP32 Controller sketch is in `firmware/esp32/` (JB-007, 2 Dec 2026), the ESP32-CAM sketch is still outside this repository, and the ESP32 Controller sketch has no server connection. The fixed alarm and access rules that drive these messages are in `architecture.md` section 6.1.

Values marked *to agree* are still open. Do not fill them with assumptions in code. Numbers marked as starting values may be tuned during testing.

## Decisions

| Topic | Decision |
|---|---|
| Transport | HTTPS `POST` from the ESP32 and ESP32-CAM to the API (section 2). No MQTT or WebSocket. |
| Network | Normal 2.4 GHz Wi-Fi (home, office, or a phone hotspot). No cellular backup. |
| Firmware | Arduino framework. The ESP32 Controller sketch is in `firmware/esp32/` (JB-007, 2 Dec 2026); the ESP32-CAM sketch exists outside this repository and will move into `firmware/esp32-cam/`. |
| Device token delivery | Written in a local `secrets.h` and flashed over USB (section 4.1). No setup portal. |
| Heartbeat | Every 30 s from each board, `POST /api/v1/device/heartbeat`. A board is **Offline** after 90 s without one (three missed); each board raises its own `device.connectivity` messages (section 5). |
| Telemetry | Every 60 s from the ESP32 Controller, `POST /api/v1/device/telemetry`; kept 90 days. |
| Clock | NTP sync after Wi-Fi connects; events carry the device time (section 3). |
| Offline buffer | Up to about 50 unsent events in flash, resent when Wi-Fi returns. |
| ESP32 ↔ ESP32-CAM | UART only, text commands (section 6). |
| Photos | Taken only on an alarm. ESP32-CAM uploads them one per request to `POST /api/v1/device/evidence`; the **server** sends them to Telegram and raises `camera.upload_failed` when none arrives within 60 s of the alarm (section 6). |
| Safe PIN | 6 digits set by the Master on the web, synced to the ESP32 through the heartbeat and `GET /api/v1/device/config` as a salted SHA-256 verifier, checked on the ESP32 (section 4.2). |
| Events and severity | The catalogue in section 3.1; `POST /api/v1/device/events` from the ESP32 Controller, one event per request; kept 365 days. |
| Device token | `jbx_dev_` plus 32 random bytes; the server stores only its SHA-256 hash (section 4). |
| Photo storage | A private directory or volume on the VPS (`EVIDENCE_DIR`), included in backups, kept 90 days (section 6). |
| Photo access | Master and Member can view; only the Master can delete. |
| Web and mobile updates | Polling every 15 s on pages with live data; readings older than 3 min are Stale (section 7). |

## 1. Constraints

- ESP32 (DevKit) is the main controller; ESP32-CAM is a separate camera board.
- Physical access never depends on the server or the internet. Access is checked on the ESP32 itself.
- The server never commands the safe. Remote unlock from the dashboard or the mobile app is out of scope (removed by the owner on 5 Nov 2026).
- Web, API, and PostgreSQL run on one VPS behind a reverse proxy with HTTPS.
- The Telegram Bot Token stays on the server, encrypted (`database.md` section 2.8). It is never put in firmware.

Because the server only receives reports and never sends commands, the device always starts the connection. This also fits the usual network: the safe sits on a Wi-Fi behind NAT, where the VPS cannot reach it.

## 2. Transport: HTTPS from the device to the API

```text
ESP32 DevKit (Wi-Fi, behind NAT)
  ├─ HTTPS POST ─▶ https://<public domain>/api/v1/device/...  (reverse proxy, public)
  │                   └─▶ Bun + Elysia API ─▶ PostgreSQL ─▶ Telegram queue
  └─ UART "CAPTURE:..." ─▶ ESP32-CAM
                              └─ HTTPS POST photos ─▶ /api/v1/device/evidence
Web / mobile ◀─ polling the API (SSE later if needed)
```

- **TLS on the boards (decided by the project owner on 3 Dec 2026, from the TLS audit of the same day):**
  - Both boards use the Arduino-ESP32 core, pinned to **3.3.12 or later**: `NetworkClientSecure` with `client.useBuiltinCACertBundle()`, then `HTTPClient::begin(client, url)`. The function first appears in 3.3.12; earlier 3.x cores only have `setCACertBundle()` with a bundle you supply yourself.
  - Trust store: the core's built-in **Mozilla FULL** CA bundle (146 roots, about 66 KB of flash, measured with ESP-IDF v5.5 `gen_crt_bundle.py`). It holds ISRG Root X1 and X2, GTS Root R1 to R4, GlobalSign, and SSL.com, so a CDN switching between these CAs does not break the boards. The smaller "common" bundle lacks SSL.com and is not used.
  - TLS 1.2 or later with hostname verification on. The boards negotiate TLS 1.2, because TLS 1.3 is off in the core's mbedTLS build. Connect by hostname, never by IP, so SNI and the hostname check work.
  - Never `setInsecure()`, not even on a lab bench, and no plain HTTP. No pinning of a leaf or intermediate certificate, and no single hand-picked root.
  - Sync the clock with NTP before the first HTTPS request.
  - **OTA** is the update path for the firmware and with it the CA bundle, which is fixed at build time. The OTA mechanism (image source, signing, trigger) is still to be designed in JB-008.
  - Still open, to be measured before they become decisions:
    - the partition scheme of both boards. The ESP32 Controller's compiled size must fit an OTA slot of Minimal SPIFFS (about 1.9 MB). The ESP32-CAM's default `huge_app` has no OTA slot, so it is **not** final: OTA partition options must be checked against the measured CAM firmware size;
    - the ESP32-CAM's free internal RAM while the camera and TLS run together;
    - the CDN zone's minimum TLS version: set to 1.2 by the owner on 3 Dec 2026, so the boards' TLS 1.2 is accepted.
  - The hardware team's step-by-step guide and tests are in `firmware/TLS.md`.
- Earlier rule, still valid: the firmware uses `HTTPClient` and verifies the server certificate. Decided on 2 Dec 2026 (`deployment.md` section 3): the boards connect to the public production deploy. When a CDN or tunnel such as Cloudflare terminates TLS, the board sees the CDN's chain, whose root CA can change (for example Google Trust Services or Let's Encrypt); the firmware must trust every root CA the CDN may use, and the owner gives the hardware team the chain actually served after the deploy (JB-010). How to check the served chain: `deploy/README.md` section 6.
- The device routes are in `api-contracts.md` section 4. Implemented: `GET /api/v1/device/whoami` (to test a key), `POST /api/v1/device/heartbeat` (both boards), and `POST /api/v1/device/telemetry` (ESP32 Controller only); the heartbeat is its own route, decided 30 Nov 2026. `POST /api/v1/device/events` (ESP32 Controller only) is implemented too (JB-004, 30 Nov 2026), and so are `POST /api/v1/device/evidence` (ESP32-CAM only, JB-005, 1 Dec 2026) and `GET /api/v1/device/config` (ESP32 Controller only, the Safe PIN data, JB-006, 1 Dec 2026).
- Heartbeat, telemetry, and event bodies are JSON of at most 2 KB; a larger body gets `413`. Unknown fields are ignored. A photo is a raw `image/jpeg` body of at most 300 KB with its details in headers (section 6).
- Sending must not block the main loop. An HTTPS request can take 1–2 s; the keypad, reed switch, and MPU6050 must keep being read meanwhile (for example a separate FreeRTOS task or a non-blocking send queue).

### Why not MQTT or WebSocket

They pay off when the server must push commands to the device. JagaBox has none, and MQTT would add a broker to run, secure, and back up on the VPS. HTTPS reuses the existing API, reverse proxy, validation, and logging. Revisit only if a server-to-device feature is approved later.

## 3. What the device sends

| Message | From | When | Content |
|---|---|---|---|
| Heartbeat | ESP32, ESP32-CAM | every 30 s | `firmware_version`, `rssi_dbm`, optional `uptime_s` (not stored) and `applied_config_version` (stored for the ESP32 Controller, section 4.2); answered with `config_version` |
| Telemetry | ESP32 | every 60 s | optional `occurred_at`, SHT31 `temperature_c` and `humidity_pct` (each `null` when the SHT31 gives no valid reading), `door` `open`/`closed` (reed switch), `lock` `locked`/`unlocked` (software) |
| Event | ESP32 | when it happens | `event_id`, `code`, optional `occurred_at` and `payload`; one event per request, answered with `204` |
| Evidence | ESP32-CAM | on an alarm | 2–3 JPEG photos, one per request as a raw `image/jpeg` body, with headers `X-Alarm-Reason`, `X-Capture-Id`, `X-Photo-Sequence`, and optional `X-Captured-At`; answered with `204` |

The heartbeat and telemetry fields were decided by the project owner on 30 Nov 2026 (ticket JB-003); the exact rules are in `api-contracts.md` sections 4.1 and 4.2:

```json
{ "firmware_version": "1.0.0", "rssi_dbm": -61, "uptime_s": 3600, "applied_config_version": 0 }
```

```json
{ "occurred_at": "2026-11-30T10:00:00Z", "temperature_c": 27.4, "humidity_pct": 58, "door": "closed", "lock": "locked" }
```

The heartbeat answer is `{ "config_version": N }`: for the ESP32 Controller the current Safe PIN version (`0` while no PIN was saved), for the ESP32-CAM always `0` (JB-006, section 4.2). Telemetry is answered with `204`.

The event fields were decided by the project owner on 30 Nov 2026 (ticket JB-004); the exact rules are in `api-contracts.md` section 4.2.1:

```json
{ "event_id": "01JDX3Z7K8Q2M5N4P6R8S0T2V4", "code": "access.denied", "occurred_at": "2026-11-30T10:00:00Z", "payload": { "method": "pin" } }
```

- `event_id` is generated on the ESP32: 1 to 64 characters from `0-9 A-Z a-z . _ : -`, unique per board. It is the idempotency key for events: the API answers a repeat with `204` and ignores it, so retries never create duplicates. The firmware should use a ULID. Whatever it uses must stay unique across reboots and reflashes; an id that repeats after a reflash would make the server silently drop a new event. Telemetry has no `event_id`; a retried reading is stored again.
- `payload` is a JSON object with only the fields the code allows: `method` (`rfid` or `pin`) required for `access.denied` and optional for `alarm.access_failed` and `alarm.cleared`, and optional `peak_g` (0 to 16) for `alarm.shock`. Other codes take none. Fields the code does not allow are dropped and never stored.
- `occurred_at` (events and telemetry) comes from the ESP32 clock after NTP sync (for example `configTime(0, 0, "pool.ntp.org")`). If the clock is not synced yet, the device leaves it out and the API uses its own `received_at`. The API always stores `received_at` too (`database.md` sections 2.4 and 2.5). For telemetry the API refuses an `occurred_at` more than 5 min ahead of the server or before 2026-01-01 with `422`, so the firmware should leave it out rather than send an unsynced time. For an event the API does not refuse such a time: it stores the event with `occurred_at` `null`, so a buffered event is never lost to a bad clock. A malformed `occurred_at` is refused with `422` on both routes.
- Raw RFID identifiers and PIN digits are never sent.

### 3.1 Event catalogue

Decided on 25 Nov 2026, from the rules in `architecture.md` section 6.1:

| Code | When | Severity | Telegram category |
|---|---|---|---|
| `access.granted` | Correct card and PIN; the safe unlocks | Info | none |
| `access.denied` | Each wrong card or wrong PIN; payload `method`: `rfid` or `pin` | Warning | none (only the third one notifies, below) |
| `alarm.access_failed` | The third failed access | Critical | `access.denied` |
| `alarm.door_forced` | Door opened while locked | Critical | `alarm.door_forced` (new, default On) |
| `alarm.shock` | MPU6050 above the limit while locked | Critical | `motion.unexpected` |
| `alarm.cleared` | The alarm stops after a correct card or PIN | Info | none |
| `door.opened` / `door.closed` | Reed switch change (closing also locks) | Info | `door.state_changed` (default Off) |

Server-side events: the device going Offline and coming back (Warning, `device.connectivity`), a failed photo upload (Warning, `camera.upload_failed`), and the temperature or humidity limits in section 9 (Warning, `environment.threshold`). Temperature and humidity are telemetry only; there is no local temperature or humidity alarm.

Implemented in ticket JB-004 (30 Nov 2026, `apps/api/src/lib/event-catalogue.ts`): the eight device codes above with their severities and categories, and the server events stored as rows in `device_events` (`database.md` section 2.5) with these codes: `device.offline` and `device.online` (from the JB-003 sweep and heartbeat transitions, in the same transaction), `environment.temperature_high`, and `environment.humidity_high`, all Warning. `camera.upload_failed` (Warning) is raised by the server since JB-005 (1 Dec 2026) when a photo alarm gets no photo within 60 s (section 6). The Telegram detail line of each code is listed in `api-contracts.md` section 4.2.1; none holds an RFID identifier or PIN digits.

## 4. Device identity and authentication

- Each board (the ESP32 and the ESP32-CAM) is a separate component of the registered SmartSafe with its own secret token (Device Key), created by the Master in Settings / Device Connection. The token is shown once; this is a decided default, like the temporary password. The page is documented in section 4.3 and `../design/handoffs/settings-device-connection-design-handoff.md` (30 Nov 2026). The registry, the keys, and the device guard are implemented in the API (ticket JB-002, 30 Nov 2026; `api-contracts.md` sections 4 and 8); the web page (JB-011) and the firmware integration (JB-008) are not.
- The device sends it as `Authorization: Bearer <device token>` over HTTPS. The API stores only a hash, like session tokens, and never logs the raw value. Every failure (missing, malformed, unknown, or revoked token) gets the same `401` body.
- A device token can only write data for its own device and read its own configuration (the safe PIN data, section 4.2; only the ESP32 Controller's token can read it). It cannot call user routes; user sessions cannot call device routes.
- The Master can revoke a device token and issue a new one. Revoking stops that board at once, even before it is reflashed, because the API checks the key on every request.
- Device routes get their own rate limit and strict payload validation with size limits. Implemented: 30 failed token attempts per IP per 15 minutes, counted before the database lookup, and 120 requests per board per minute; both answer `429` with `Retry-After`. A route can also be limited to one board (`403` for the other): telemetry, events, and config accept only the ESP32 Controller, evidence only the ESP32-CAM.
- Token format: `jbx_dev_` followed by 32 random bytes in base64url. The server stores only its SHA-256 hash.
- No per-request signature on top of TLS: Bearer over verified TLS is enough for this project.

### 4.1 Getting the token onto the board

The token, Wi-Fi credentials, and API address are compiled into the firmware from a local header and flashed over USB:

```cpp
// secrets.h: never committed; the repository keeps only secrets.example.h
#define WIFI_SSID     "your-wifi-name"
#define WIFI_PASS     "your-wifi-password"
#define API_BASE_URL  "https://your-domain/api/v1"
#define DEVICE_TOKEN  "paste-the-token-shown-once-here"
```

- When the firmware enters this repository, add `secrets.h` to `.gitignore` and commit only `secrets.example.h` with placeholders.
- Changing the Wi-Fi network, the server address, or the token means editing `secrets.h` and flashing again. The owner chose this for simplicity; a Wi-Fi setup portal (for example WiFiManager) was considered and not chosen.

### 4.2 Safe PIN sync

Decided on 25 Nov 2026 (`architecture.md` section 6.1):

```text
Master changes the PIN on the web
  → the server stores a salted hash of it (never the PIN) and bumps a config version
  → the next heartbeat answer (within ~30 s) says the config changed
  → the ESP32 fetches the new PIN data (GET /api/v1/device/config) and stores it in NVS
  → its next heartbeats report the applied version; the web shows "applied"
Opening: card + PIN are checked on the ESP32 against that data, no internet needed
```

- The heartbeat answer carries a config version; the ESP32 fetches its config only when the version differs. `config_version` is in the heartbeat answer since JB-003; since JB-006 (1 Dec 2026) it is the current Safe PIN version for the ESP32 Controller (`0` while no PIN was saved, `1` for the first PIN, one more on every save) and always `0` for the ESP32-CAM.
- The ESP32 reports the version it applied as `applied_config_version` in every heartbeat, so the web can show "waiting for the safe" or "applied". Stored since JB-006 for the ESP32 Controller only, with the time it first reported that value; the camera's value is ignored.

Decided by the project owner on 1 Dec 2026 and implemented in ticket JB-006 (contract in `api-contracts.md` sections 4.1, 4.2.3, 8.1, and 8.4; storage in `database.md` sections 2.3 and 2.12):

- **Route:** `GET /api/v1/device/config`, ESP32 Controller only (the ESP32-CAM gets `403`). It returns `{ "config_version": N, "safe_pin": { "algorithm": "sha256", "salt": "<32 hex>", "hash": "<64 hex>" } }`, or `{ "config_version": 0, "safe_pin": null }` while no PIN was saved.
- **PIN data:** a new random 16-byte salt on every save and SHA-256 of the salt bytes followed by the 6 digits as ASCII, computed again on the ESP32 with mbedtls and compared in constant time. Test vector: salt `000102030405060708090a0b0c0d0e0f` and PIN `123412` give `b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d`.
- **At rest on the server:** only the salt and hash, sealed with the secret box (AES-256-GCM, `NOTIFICATION_SECRET_KEY`, purpose `safe-pin-verifier`). The PIN is never stored, logged, returned to a user, or put in audit metadata. After a change of `NOTIFICATION_SECRET_KEY` the config route answers `503 config_unavailable` until the Master saves the PIN again; the ESP32 keeps its last PIN meanwhile.
- **Setting it:** Master only, PIN typed twice, and the Master's password asked again, sharing the Device Key routes' limit of 5 wrong passwords per 15 minutes (`api-contracts.md` section 8.4). Each save writes `device.safe_pin_set` with only the version.
- **Reset to the firmware PIN** (JB-013, decided 3 Dec 2026): the Master can take a web PIN back, with the password asked again. The server deletes the verifier, bumps the config version, and answers the config route with `"pin_mode": "firmware_default"`. The board erases its PIN data, uses its firmware PIN, and reports the new version; only then does the page say "Using the firmware default PIN".
- **Firmware rules** (JB-008): always send `applied_config_version` (`0` when holding no PIN data), report the version from the config response, go back to the firmware PIN only on an explicit `"pin_mode": "firmware_default"`, never fall back to the firmware default PIN on `safe_pin: null` alone or `503`, never print PIN digits over Serial, and use flash and NVS encryption if possible (`api-contracts.md` section 4.2.3).
- **Limits:** 6 digits from 1 to 4 are 4,096 combinations, so whoever holds a verifier (the ESP32's flash, a database dump with the key, or the ESP32 Controller's Device Key) can find the PIN quickly. The real controls are no plain-text PIN on the server, delivery only to the ESP32 Controller's key over TLS, the RFID card before the PIN, and the alarm after the third failed access.

### 4.3 Settings / Device Connection page

The page content was decided by the project owner on 29 Nov 2026. The Figma design and implementation handoff were completed on 30 Nov 2026: [`settings-device-connection-design-handoff.md`](../design/handoffs/settings-device-connection-design-handoff.md), frame `Settings / Device Connection / Desktop - 1440`, node `65:1823`. The screen design is ready. The API routes for registration, status, and Device Keys are implemented (ticket JB-002, 30 Nov 2026; `api-contracts.md` section 8). The heartbeat values and the diagnostics facts are added to the status by JB-003 (30 Nov 2026), and the photo facts by JB-005 (1 Dec 2026). The Safe PIN API is implemented (JB-006, 1 Dec 2026; `api-contracts.md` sections 4.2.3 and 8.4). The web page is implemented (JB-011, 1 Dec 2026, route `/settings/device-connection`; the owner checked it against the Figma frame at 1440). Firmware integration is not implemented yet.

It is one page under the Device Connection tab in Settings, with five sections. There are no sub-pages and no fourth Settings tab.

| Section | Shows | Who sees it |
|---|---|---|
| Registered Devices | The SmartSafe as one logical device: name, Device ID, Active or Inactive, and Last Sync. A Register button while no SmartSafe exists. | Master; Member read-only, without Register |
| Device Components | Two linked cards, **ESP32 Controller** and **ESP32-CAM**: Device Status (Online, Offline, or `Belum terhubung`), last heartbeat, firmware version, and Wi-Fi signal (RSSI). The Device Key state is shown in Device Provisioning, not repeated in these cards. | Master and Member |
| Device Provisioning | The Device Key of each component: create, rotate, revoke. | Master only |
| Device Diagnostics | Health checks across the system, each OK, Warning, or No data: telemetry arriving, sensors reporting, device clock (NTP), safe PIN in sync, last photo upload. No sensor values. | Master and Member |
| Safe PIN | Set the 6-digit safe PIN, and whether the safe has applied it (section 4.2). | Master only |

Rules for the page:

- "Device Key" on screen is the device token in this document (section 4). Its configured/no-key state is shown in Device Provisioning; the Device Components cards use the separate label `Device Status` for Online/Offline.
- The system serves one safe: one SmartSafe, and at most one active Device Key per component (ESP32 Controller, ESP32-CAM). Replacing a board means revoking its key and creating a new one.
- Active or Inactive describes registration, not connection. The connection shows in Last Sync and in each component card's Device Status: Offline after 90 s without a heartbeat (section 5). Last Sync in Registered Devices uses the ESP32 Controller heartbeat as the main board; the API follows this (`last_sync_at`). A component with no active key, or that has never sent a heartbeat, shows `Belum terhubung` (not connected) with its other values as `—`; Offline is only for a board that has an active key, was connected, and went silent (decided 30 Nov 2026). After a Revoke the board stays `Belum terhubung` until it sends a heartbeat with a new key, because Revoke resets its stored connectivity (JB-003). The API still returns the stored heartbeat values of a `Belum terhubung` board, for example after a Revoke; the UI shows `—`.
- Device ID: `JB-SAFE-` followed by a 4-digit sequence number, generated by the server on Register (decided 30 Nov 2026). The name is always `SmartSafe`; there is no name field. Register asks for no password but writes an audit entry (decided 30 Nov 2026).
- The SmartSafe is Active while the ESP32 Controller has a valid Device Key, and Inactive when it has none or it was revoked (decided 30 Nov 2026).
- A new or rotated key is shown once in a dialog with a Copy button, a warning that it cannot be shown again, and the next step: paste it into `secrets.h` and flash the board (section 4.1).
- Create, Rotate, and Revoke ask for the Master's password again (Create decided 30 Nov 2026). Rotate and Revoke warn that the old key stops working at once. After Rotate the board reads as Offline (once its last heartbeat is older than 90 s) until it is flashed with the new key. After Revoke the board has no key, so it shows `Belum terhubung`, and if it was the ESP32 Controller the SmartSafe becomes Inactive. Register, Create, Rotate, and Revoke each write an `account_audit_logs` entry without the key.
- Diagnostics answers "are the device and its data flow healthy?", not "what is the state of the safe?". Sensor values (temperature, humidity, door, lock) stay on Dashboard and Monitoring and are not repeated here. Per-module details (Online or Offline, last heartbeat, firmware version, RSSI) stay in the Device Components cards (decided 29 Nov 2026, option B). The checks:
  - **Telemetry received:** time of the last telemetry; Warning when it is older than 3 min (Stale, section 7). API: `diagnostics.last_telemetry_at`.
  - **Sensors reporting:** whether the SHT31 sends valid values; shows OK or No data, never the value. API: `diagnostics.sensors_reporting`, from the latest telemetry having both `temperature_c` and `humidity_pct`.
  - **Device clock (NTP):** whether the device sends its own time or only the server's `received_at` is available (section 3). API: `diagnostics.device_clock_synced`, from the latest telemetry carrying `occurred_at`. The check stays on telemetry even though events now exist (JB-004): telemetry arrives every 60 s, while events are sporadic.
  - **Safe PIN in sync:** whether the config version the safe applied matches the latest (section 4.2); No data while the Master has never saved a PIN. API: `diagnostics.pin_in_sync` (JB-006): `true` when the ESP32 Controller's reported version equals the latest, `false` otherwise, `null` while no PIN was saved; returned to Master and Member.
  - **Last photo upload:** whether the last alarm photo arrived or failed. API: `diagnostics.last_photo_at` (newest stored photo) and `diagnostics.last_photo_failed_at` (newest `camera.upload_failed`, raised by the server, section 6); the newer of the two is the last result, and both `null` is No data.
- The API returns raw facts, not OK/Warning (decided 30 Nov 2026, JB-003): `diagnostics: { last_telemetry_at, sensors_reporting, device_clock_synced, last_photo_at, last_photo_failed_at, pin_in_sync }` in `GET /api/v1/settings/device-connection`, for Master and Member (`api-contracts.md` section 8.1). The telemetry facts are `null` until the first telemetry, the photo facts until the first photo or failure (JB-005), and `pin_in_sync` until the first saved PIN (JB-006). The web page (JB-011) maps them to OK, Warning, or No data.
- There is no Test Sensor or Test connection button: the server cannot reach a board, because every request starts at the device, and the camera takes photos only on an alarm. The page refreshes by polling every 15 s (section 7); the sidebar status card and the header chip show the ESP32 Controller's Device Status from the same poll (one shared store, JB-012, 1 Dec 2026).
- Safe PIN: 6 digits from 1 to 4, typed twice. After saving, the PIN is never shown again. The sync status is `Belum ada PIN baru` until the Master saves a PIN, then `Menunggu brankas` until the safe applies it, then `Sudah diterapkan` with the time (decided 30 Nov 2026), and until a PIN is set it says the safe still uses the firmware's default PIN. Saving asks for the Master's password again (decided 1 Dec 2026). The API returns this as `safe_pin: { status: not_set | pending | applied, set_at, applied_at }`, to the Master only (`api-contracts.md` section 8.1).
- A Member sees Registered Devices, Device Components, and Device Diagnostics. Device Provisioning and Safe PIN are hidden; the API also denies those actions to a Member, and its status response for a Member leaves out the Device Key state entirely.
- No Wi-Fi or API endpoint settings: both live in `secrets.h` (section 4.1).
- States to handle in implementation: loading, no SmartSafe registered, a component without a key (`Belum terhubung`), no data received yet, Offline, Stale, and a load error. The handoff documents these states; they do not all have separate Figma frames.

Still open:

- ~~Changing the safe PIN asks for the Master's password~~: decided by the project owner on 1 Dec 2026, yes, with the Device Key routes' password limit (JB-006).
- ~~Deregistering the SmartSafe~~: built in JB-014 (3 Dec 2026), below.

Deregister (JB-014, decided 3 Dec 2026): a red-outlined `Deregister` button in Registered Devices, Master only. Its dialog warns that both Device Keys stop at once and that history stays, then asks for the Device ID typed again and the Master's password. Every key is revoked, so a board gets `401` until it is flashed with a key of a new SmartSafe. Events, telemetry, and photos stay as history in Alerts, Camera, and the Monitoring trend; the live values and the diagnostics follow only the registered SmartSafe. The page goes back to "No SmartSafe registered yet", and Register gives the next Device ID (for example `JB-SAFE-0002`) with no web PIN, so the safe uses its firmware PIN. No Telegram message; the audit entry is `device.smartsafe_deregistered` (`api-contracts.md` section 8.5). When to use it, and why a second safe needs a separate installation: [`../guides/smartsafe-deregister.md`](../guides/smartsafe-deregister.md). One SmartSafe per installation stays the rule (decided 3 Dec 2026).

The storage of the SmartSafe, its components, and their keys was decided on 30 Nov 2026 and implemented in JB-002 (`database.md` section 2.3). The route names, error codes, and audit actions were approved the same day (`api-contracts.md` section 8).

## 5. When the connection fails

- The safe keeps working locally: access, alarm, buzzer, and display do not wait for the server.
- Up to about 50 unsent events are kept in flash and resent oldest first when Wi-Fi returns.
- Retries use a growing delay so a down server is not flooded.
- What the firmware does with each answer to `POST /api/v1/device/events` (decided 30 Nov 2026, `api-contracts.md` section 4.2.1): `2xx` removes the event from the buffer (a repeat also gets `204`); `400`, `413`, `415`, and `422` drop it, because it can never be accepted as sent; `401`, `429`, `5xx`, and network errors keep it and retry with backoff; `403` means the board is flashed with the wrong board's key.
- The API marks a board **Offline** after 90 s without a heartbeat, stores a `device.offline` event and queues a `device.connectivity` notification, and does the same with `device.online` when it reconnects. **Stale** applies to readings older than 3 min; the API does not compute it, the apps derive it from the reading time. Decided by the project owner on 30 Nov 2026 and written in JB-003 (`api-contracts.md` section 4):
  - Both boards raise `device.connectivity` separately. The detail line names the board: "ESP32 Controller went offline (no heartbeat for 90 s)." and "ESP32 Controller is back online." (or `ESP32-CAM`).
  - Each board's last recorded state is kept in `device_components.connectivity` (`not_connected`, `online`, `offline`; `database.md` section 2.3). Only a board that was `offline` sends "back online"; a `Belum terhubung` board (no key, never sent a heartbeat, or revoked) becomes Online without a message. Revoke resets the state to `not_connected`; Rotate leaves it.
  - A sweep in the API runs every 15 s and skips the first 90 s after the API starts, so the boards can reach a restarted API before they are judged. Only a board with an active key can go Offline.
  - Each offline and each reconnect is sent exactly once: the state change is a conditional update, and the event row and the message are written in the same transaction. Whether the message reaches Telegram follows the Telegram settings and the routing of `device.connectivity` (default On).
- Heartbeat is not the theft signal: a forced door or a shock is sent as an event at once. Heartbeat only shows that the safe went silent (power cut, Wi-Fi down, firmware hang).

## 6. ESP32 and ESP32-CAM

Decided by the hardware team:

- **Link:** UART only, no trigger pin and no `event_id` over the wire. Wiring: DevKit D17 (TX) → camera GPIO14, camera GPIO15 → DevKit D16 (RX). The only free DevKit pin left is D15, so there is no room for more wires.
- **Commands:** the DevKit sends `CAPTURE:PINTU` (door forced), `CAPTURE:GUNCANG` (shock), or `CAPTURE:AKSES` (third failed access). The camera answers `OK` or `ERR`.
- **When:** only on an alarm (`architecture.md` section 6.1). A single wrong card or PIN takes no photo.
- **Photos:** VGA, JPEG quality 12, 2–3 shots in a row per alarm. The 200 KB per photo estimate is unproven; check `fb->len` while testing and set the upload size limit from the measured values.
- **No SD card:** the camera's SD slot shares GPIO14 and GPIO15 with the UART, so photos are not stored on the camera.

Decided by the project owner on 25 Nov 2026:

- **Upload path:** ESP32-CAM uploads the photos to `POST /api/v1/device/evidence` with its own device token and the alarm reason. The server stores them for the Camera & Evidence page and sends them to the Telegram group itself. The current firmware sends photos straight to Telegram; that has to change, because it would put the Bot Token in the camera firmware and leave the web gallery empty.

Also decided on 25 Nov 2026:

- **Linking photos to events:** the camera sends the reason (`PINTU`, `GUNCANG`, or `AKSES`) with the upload. The server attaches the photos to the latest alarm event of the matching type from the same safe within 60 s; otherwise they are kept without an event.
- **Upload limit:** 300 KB per photo and 3 photos per alarm, as a starting value until `fb->len` is measured.
- **Storage:** a private directory or volume on the VPS, never served directly by the reverse proxy, included in backups. Photos are deleted 90 days after capture by the existing cleanup job, like finished notification deliveries.
- **Access:** Master and Member can view photos through the API; only the Master can delete one.
- **Telegram:** sending photos changes the rule "messages never contain photos" (`api-contracts.md` section 7) and needs `sendPhoto` in the send queue.

Decided by the project owner on 30 Nov 2026 and implemented in ticket JB-005 (1 Dec 2026; contract in `api-contracts.md` sections 4.2.2 and 9, table in `database.md` section 2.7):

- **One photo per request:** `POST /api/v1/device/evidence` with the ESP32-CAM's key (the ESP32 Controller gets `403`). The body is the raw JPEG as `image/jpeg`, at most 300 KB; the details travel in headers: `X-Alarm-Reason` (`PINTU`, `GUNCANG`, or `AKSES`), `X-Capture-Id` (one id per alarm, shared by its photos; the firmware should use a ULID that stays unique across reboots and reflashes), `X-Photo-Sequence` (`1` to `3`), and optional `X-Captured-At` (an implausible time is stored as `null`). A new photo and a repeat (same camera, capture id, and sequence) both get `204`. The server checks the JPEG structure itself and allows 60 photos per hour per camera.
- **Failed uploads are detected by the server**, not reported by the camera: a `PINTU`, `GUNCANG`, or `AKSES` alarm event (`alarm.door_forced`, `alarm.shock`, `alarm.access_failed`) gets a photo due time 60 s after it is received. A check every 15 s, next to the Offline sweep, takes each overdue alarm; it links photos received from 60 s before to 60 s after the alarm, and if none arrived and the ESP32-CAM has an active Device Key, it stores a `camera.upload_failed` event (Warning, on the ESP32-CAM) and queues category `camera.upload_failed` (default Off) with the detail "No photo arrived from the ESP32-CAM within 60 s of the alarm.".
- **Linking, on the server clock, both ways:** a photo links to the latest matching alarm from the same safe received in the previous 60 s, at most 3 photos per alarm; an alarm that arrives after its photos links the waiting ones. A photo that matches no alarm is kept unlinked.
- **Telegram:** every photo is queued under the category of its reason (`PINTU` → `alarm.door_forced`, `GUNCANG` → `motion.unexpected`, `AKSES` → `access.denied`), linked or not, following the routing switches. It is sent with `sendPhoto` and the caption `📷 SmartSafe · <label> · photo <n>` with the time in WIB. A photo whose row or file is gone when it is due fails as `photo_unavailable`; a disk read error is retried on the normal Telegram retry schedule and then fails as `photo_unavailable` (`api-contracts.md` section 7.4).
- **Storage:** `EVIDENCE_DIR`, an absolute path with no default, read only by the API server. The API creates it with mode `0700` on start if needed, checks it can write there, and removes half-written files; photos are files with mode `0600` named `<yyyy>/<mm>/<uuid>.jpg` by the server (UTC receive month and row id), never by the camera. Uploads get `503 storage_unavailable` while less than 1 GB is free. On the VPS it is `/var/lib/jagabox/evidence` on a named volume mounted only into the API container and backed up with the database dump (`deployment.md`).
- **Retention:** 90 days after the server received the photo, the cleanup removes the file and then its row, and later the empty or orphaned month folders.

## 7. How the dashboard gets updates

Decided: the web and mobile apps poll every 15 s on pages with live data. Readings older than 3 min (three missed telemetry messages) show as **Stale**. Consider SSE later if polling cost or delay becomes a real problem; the device protocol does not change either way.

## 8. Effect on deployment

See also `api-contracts.md` section 8 (device connection), section 4.2.2 (evidence upload), and section 9 (evidence storage).

- `/api/v1/device/*` must be reachable from the public internet over HTTPS, because an ESP32 cannot join Tailscale. Decided 2 Dec 2026: the boards use the public production deploy; staging stays Tailscale-only. `deploy/README.md` section 6 covers a CDN or tunnel in front: skip WAF and bot challenges for `/api/v1/device/*`, trust the CDN's client-IP header (`CF-Connecting-IP` for Cloudflare), and give the hardware team the root CAs the CDN may serve.
- Evidence photos are stored on the VPS under `EVIDENCE_DIR` (section 6), never served by the reverse proxy, and must be in the backup (`deployment.md`).

## 9. Notification categories

The Telegram catalogue (`database.md` section 2.9) has seven categories. The original six are kept, including `environment.threshold`, which the owner wants kept even though there is no local temperature or humidity alarm. A seventh category, `alarm.door_forced` ("Safe forced open", default On), was added by the owner on 25 Nov 2026 for the most serious alarm and is first in the routing list. Also decided on 25 Nov 2026: the label of the `access.denied` category "RFID access denied" is renamed "Access denied (3 failed attempts)", because only the third failed access notifies. Both are in the code (ticket JB-001). The mapping from events to categories is in section 3.1; it is in the code since ticket JB-004 (30 Nov 2026, `apps/api/src/lib/event-catalogue.ts`). `device.connectivity` ("Device offline / reconnected") is raised by the server for each board separately, with a detail line that names the board (section 5, ticket JB-003).

`environment.threshold` is checked by the **server** on the 60 s telemetry (decided 25 Nov 2026). The buzzer does not sound, and dashboard users cannot change the values:

| Reading | Notify when | Must last | Can notify again after |
|---|---|---|---|
| Temperature | above 45 °C | 2 readings in a row (about 2 min) | it drops below 40 °C |
| Humidity | above 80 % RH | 1 hour | it drops below 75 % RH |

Implemented in ticket JB-004 (30 Nov 2026; details in `api-contracts.md` section 4, "Temperature and humidity messages"):

- Each telemetry reading is checked in the same transaction that stores it. Each limit notifies once per crossing and is re-armed only by a reading below the re-arm value; the state is kept in `device_components.temperature_alerted_at` and `humidity_alerted_at`.
- Comparisons are strict: exactly 45 °C or 80 % does not count, and exactly 40 °C or 75 % does not re-arm.
- A `null` reading is skipped, so a single invalid SHT31 reading between two hot readings does not break the run. A gap of more than 3 min between two valid readings breaks it.
- Runs are timed with the server clock (`received_at`). The humidity hour is measured from the first to the latest valid reading of the run.
- The alert is claimed and stored as an `environment.temperature_high` or `environment.humidity_high` event even when Telegram is off or `environment.threshold` is routed Off.

These are starting values, kept as constants in `apps/api/src/lib/event-catalogue.ts`. The SHT31 sits in a closed box with the ESP32 and the solenoid, so it may read warmer than the room: record a day of normal readings on the real safe and adjust. If humidity notifications come too often in a room without air conditioning, raise the limit to 85 %; silica gel inside the safe is recommended.

## 10. Still open

Details left for implementation and testing, not product decisions:

1. ~~Exact payload fields for evidence~~: decided on 30 Nov 2026 and implemented on 1 Dec 2026 (section 6, JB-005). ~~The heartbeat and telemetry fields and the heartbeat route shape~~: decided on 30 Nov 2026 (section 3, JB-003). ~~The event fields~~: decided and implemented on 30 Nov 2026 (section 3, JB-004).
2. The UI design and handoff for Settings / Device Connection are available (section 4.3). ~~Safe PIN password confirmation~~: decided on 1 Dec 2026, the password is asked again (JB-006). The Device ID format, the storage, the Active rule, and first-key password confirmation were decided on 30 Nov 2026, and the registry, Device Keys, device guard, and Device Connection routes are implemented (JB-002). Deregistering the SmartSafe is built (JB-014, 3 Dec 2026).
3. ~~Safe PIN details: route, PIN data format, and storage at rest~~: decided and implemented on 1 Dec 2026 (section 4.2, JB-006). The PIN is set in the Safe PIN section of Device Connection (section 4.3); the web page was implemented in JB-011 (1 Dec 2026) and the firmware side is JB-008.
4. ~~How the camera reports a failed upload~~: decided on 30 Nov 2026, the server detects it 60 s after the alarm (section 6, JB-005).
5. Tuning on the real safe: the 0.35 g shock limit, the temperature and humidity limits, and the photo size limit.
6. ~~Which board going Offline raises `device.connectivity`, and that a `Belum terhubung` board never sends "reconnected"~~: decided on 30 Nov 2026, both boards separately, with the state kept per board (section 5, JB-003).
