# JB-008 — Firmware changes for the server connection

| Status | Who | Depends on |
|---|---|---|
| blocked | Hardware team | JB-007; the matching server routes from JB-003 to JB-006 (all done) |

## Goal

Make both boards follow the decided device rules and talk to the API. Items 1–4 need no server and can start as soon as JB-007 is done.

## Read first

- `docs/system-design/architecture.md` section 6.1
- `docs/system-design/device-communication.md` (all; section 2 for TLS)
- `firmware/TLS.md` (TLS rules, connection pattern, tests, and measurements)

## Scope

No server needed:

1. PIN length 6 digits (buttons 1–4), default from `secrets.h`.
2. Button debounce: `INPUT_PULLUP`, about 30–50 ms with `millis()`, no `delay()` in the main loop.
3. NTP after Wi-Fi connects (`configTime(0, 0, "pool.ntp.org")`).
4. ESP32-CAM: stop sending photos straight to Telegram and remove the Bot Token from the sketch. Log `fb->len` for a few test alarms and report the sizes, so the 300 KB limit can be confirmed.
5. Record a day of normal temperature and humidity readings inside the closed safe and report them.

Needs the server (after the matching ticket is done):

6. HTTPS with certificate verification and the device token (JB-002), without blocking the button, reed switch, and MPU6050 reading. TLS as decided on 3 Dec 2026 (`firmware/TLS.md`):
   - esp32 core 3.3.12 or later on both boards, with a compile-time check;
   - `NetworkClientSecure` with `useBuiltinCACertBundle()` (Mozilla FULL bundle);
   - TLS 1.2 or later, hostname verification on;
   - never `setInsecure()`, and no certificate pinning.
7. Heartbeat every 30 s and telemetry every 60 s (JB-003).
8. Events with `event_id` and an offline buffer of about 50 events in flash (JB-004).
9. Camera upload of 2–3 photos per alarm with the alarm reason (JB-005).
10. Read the config version from the heartbeat answer and apply the PIN data (JB-006).
11. OTA updates for both boards, which also update the CA bundle. Design the image source, signing, and trigger, and agree them with the owner before coding.
12. Partitions, chosen after measuring:
    - the ESP32 Controller's compiled size must fit an OTA slot of Minimal SPIFFS;
    - the ESP32-CAM needs an OTA-capable scheme instead of the default `huge_app`, which has no OTA slot.
13. TLS tests and measurements from `firmware/TLS.md` on both boards: must-succeed and must-fail tests, free internal heap (the ESP32-CAM while the camera and TLS run together), and handshake and upload times.

## Acceptance criteria

- The safe keeps working with Wi-Fi off: access, alarm, buzzer, LED, and TFT.
- No secret is committed.
- Items 6–10 checked against a local or staging API, or against production through the CDN.
- Every must-fail TLS test in `firmware/TLS.md` fails, and no build uses `setInsecure()`.
- Both sketches fit their chosen OTA partition, with the measured sizes and heap values recorded in the Log.

## Docs to update

- `firmware/README.md`, `device-communication.md` if a measured value changes a starting limit, `CHECKLIST.md`.

## Log

- 2026-11-25: ticket created.
- 2026-12-01: the evidence route for item 9 exists (JB-005): one photo per request, raw JPEG with the headers and the retry rule in `api-contracts.md` section 4.2.2, and firmware notes in `CHECKLIST.md` section 4.2. The server detects a missing photo itself, so the camera reports nothing. JB-003, JB-004, and JB-005 are done; the server side of item 10 still waits on JB-006, and the ticket stays blocked on JB-007.
- 2026-12-01: the server side of item 10 exists (JB-006): the heartbeat answer's `config_version` is the Safe PIN version, `GET /api/v1/device/config` returns the salt and SHA-256 verifier to the ESP32 Controller, and every heartbeat should report `applied_config_version`. The byte construction, test vector, and firmware rules (constant-time compare, report the version from the config response, never fall back to the firmware default PIN on `null` or `503`, no PIN digits over Serial, flash/NVS encryption) are in `api-contracts.md` section 4.2.3 and `CHECKLIST.md` section 4.2. JB-003 to JB-006 are all done, so the ticket is blocked only on JB-007.
- 2026-12-03: TLS decided by the owner after an audit of the core (agent, 3 Dec 2026):
  - the esp32 core 3.3.12 or later on both boards; `useBuiltinCACertBundle()` first appears in 3.3.12;
  - the Mozilla FULL bundle (146 roots, about 66 KB);
  - TLS 1.2 or later (TLS 1.3 is off in the core's mbedTLS build), with hostname verification on;
  - no `setInsecure()` and no pinning;
  - OTA as the update path for the firmware and the CA bundle.

  Recorded in `device-communication.md` section 2. The hardware guide is `firmware/TLS.md`. Items 11–13 added.

  Still pending, nothing measured on a board yet:
  - the partition choice (the ESP32-CAM's `huge_app` is not final because it has no OTA slot);
  - the ESP32 Controller's size against a Minimal SPIFFS OTA slot;
  - the ESP32-CAM's internal RAM with the camera and TLS together;
  - the CDN zone's minimum TLS version (must allow 1.2; not checked yet).

  The ticket stays blocked on JB-007.
- 2026-12-03: JB-013 adds `pin_mode` to `GET /api/v1/device/config`. Item 10 now also covers a reset: on a new `config_version` with `"pin_mode": "firmware_default"`, erase the stored PIN data, use the firmware PIN from `secrets.h`, and report that version. Fall back to the firmware PIN only on that explicit value, never on a missing `pin_mode`, `safe_pin: null` alone, a `503`, or an error (`api-contracts.md` section 4.2.3).
- 2026-12-03: camera side written by the hardware team in `firmware/esp32-cam/esp32-cam.ino`: NTP sync, `GET /device/whoami`, a heartbeat every 30 s, and 3 VGA JPEGs per `CAPTURE:PINTU|GUNCANG|AKSES` to `POST /device/evidence` with `X-Alarm-Reason`, `X-Capture-Id` (ULID), and `X-Photo-Sequence`, plus a retry queue in PSRAM following the photo retry rule. Checked against the contract by reading: the headers and the heartbeat body (`uptime_s` included) match. Open for the camera: TLS does not follow `firmware/TLS.md` yet (one pinned root, ISRG Root X1, via `setCACert()`, and an `ALLOW_INSECURE_LAB` switch for plain HTTP and `setInsecure()`); switch to `useBuiltinCACertBundle()` and remove the insecure path before it talks to the VPS. A 401 after a deregister or revoke (JB-014) is retried with backoff and logged, which is acceptable until the board is flashed with a new key. Still open for the ESP32 Controller: all HTTP items, `pin_mode` (JB-013), and the PIN items.
- 2026-12-07: the ESP32-CAM connected to production through the CDN and is shown in Device Connection (owner). Its sketch still trusts only ISRG Root X1 with `setCACert()`, so it works only while the CDN's chain leads to that root; switching to `useBuiltinCACertBundle()` (`firmware/TLS.md`) is still required. The ESP32 Controller has no server code yet, so telemetry, events, alarms, linked photos, and the PIN sync are not tested. The test data goes into the production database; there is no backup yet.
