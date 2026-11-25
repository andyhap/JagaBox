# Device Communication (MOSTLY DECIDED)

**Status:** Mostly decided on 25 Nov 2026 by the project owner together with the hardware team. Section 10 lists what is still open. Nothing here is implemented yet: the Arduino firmware exists outside this repository and has no server connection, and the API has no device routes. The fixed alarm and access rules that drive these messages are in `architecture.md` section 6.1.

Values marked *to agree* are still open. Do not fill them with assumptions in code.

## Decisions

| Topic | Decision |
|---|---|
| Transport | HTTPS `POST` from the ESP32 and ESP32-CAM to the API (section 2). No MQTT or WebSocket. |
| Network | Normal 2.4 GHz Wi-Fi (home, office, or a phone hotspot). No cellular backup. |
| Firmware | Arduino framework. It exists outside this repository and will move into `firmware/esp32/` and `firmware/esp32-cam/`. |
| Device token delivery | Written in a local `secrets.h` and flashed over USB (section 4.1). No setup portal. |
| Heartbeat | Every 30 s. The device is **Offline** after 90 s without one (three missed). |
| Telemetry | Every 60 s. |
| Clock | NTP sync after Wi-Fi connects; events carry the device time (section 3). |
| Offline buffer | Up to about 50 unsent events in flash, resent when Wi-Fi returns. |
| ESP32 ↔ ESP32-CAM | UART only, text commands (section 6). |
| Photos | Taken only on an alarm. ESP32-CAM uploads them to the API; the **server** sends them to Telegram (section 6). |
| Safe PIN | 6 digits set by the Master on the web, synced to the ESP32 through the heartbeat, checked on the ESP32 (section 4.2). |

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

- The firmware uses `HTTPClient` with `WiFiClientSecure` and verifies the server certificate against the Let's Encrypt root CA (ISRG Root X1) built into the firmware. No plain HTTP and no `setInsecure()` outside a lab bench.
- The device routes are the proposed ones in `api-contracts.md` section 4: `POST /api/v1/device/telemetry`, `/events`, `/evidence`, plus a heartbeat route (*to agree*: a separate `/device/heartbeat` or part of telemetry).
- Sending must not block the main loop. An HTTPS request can take 1–2 s; the keypad, reed switch, and MPU6050 must keep being read meanwhile (for example a separate FreeRTOS task or a non-blocking send queue).

### Why not MQTT or WebSocket

They pay off when the server must push commands to the device. JagaBox has none, and MQTT would add a broker to run, secure, and back up on the VPS. HTTPS reuses the existing API, reverse proxy, validation, and logging. Revisit only if a server-to-device feature is approved later.

## 3. What the device sends

| Message | From | When | Content |
|---|---|---|---|
| Heartbeat | ESP32, ESP32-CAM | every 30 s | alive, firmware version, Wi-Fi RSSI, uptime |
| Telemetry | ESP32 | every 60 s | SHT31 temperature and humidity, door state (reed switch), lock state (software) |
| Event | ESP32 | when it happens | event code, `event_id`, `occurred_at`, small payload |
| Evidence | ESP32-CAM | on an alarm | 2–3 JPEG photos and the alarm reason |

Example event body (field names *to agree*):

```json
{
  "event_id": "01JDX3Z7K8Q2M5N4P6R8S0T2V4",
  "code": "alarm.door_forced",
  "occurred_at": "2026-11-25T07:12:30Z",
  "payload": {}
}
```

- `event_id` is generated on the ESP32 (for example a ULID, or a boot counter plus a sequence number) and is the idempotency key: the API ignores a repeat, so retries never create duplicates.
- `occurred_at` comes from the ESP32 clock after NTP sync (for example `configTime(0, 0, "pool.ntp.org")`). If the clock is not synced yet, the device leaves it out and the API uses its own `received_at`. The API always stores `received_at` too (`database.md` sections 2.4 and 2.5).
- The event codes come from the alarm and access rules in `architecture.md` section 6.1; the final code names are *to agree*. Raw RFID identifiers and PIN digits are never sent.
- Temperature and humidity are telemetry only; there is no local temperature or humidity alarm.

## 4. Device identity and authentication

- Each board (the ESP32 and the ESP32-CAM) is a separate registered device with its own secret token, created when the Master registers it in Settings / Device Connection. The token is shown once.
- The device sends it as `Authorization: Bearer <device token>` over HTTPS. The API stores only a hash, like session tokens, and never logs the raw value.
- A device token can only write data for its own device and read its own configuration (the safe PIN data, section 4.2). It cannot call user routes; user sessions cannot call device routes.
- The Master can revoke a device token and issue a new one. Revoking stops that board at once, even before it is reflashed.
- Device routes get their own rate limit and strict payload validation with size limits.
- *To agree:* the token format, and whether a per-request signature (HMAC with a timestamp) is worth adding on top of TLS. Proposed: no, Bearer over verified TLS is enough.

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
  → the server stores it and bumps a config version
  → the next heartbeat answer (within ~30 s) says the config changed
  → the ESP32 fetches the new PIN data and stores it in NVS
Opening: card + PIN are checked on the ESP32 against that data, no internet needed
```

- The heartbeat answer carries a config version; the ESP32 fetches its config only when the version differs.
- The ESP32 reports the version it applied, so the web can show "waiting for the safe" or "applied".
- *To agree:* the route (for example `GET /api/v1/device/config`), the exact PIN data sent (for example a salted SHA-256 hash, computed on the ESP32 with mbedtls), and how it is protected at rest on the server.

## 5. When the connection fails

- The safe keeps working locally: access, alarm, buzzer, and display do not wait for the server.
- Up to about 50 unsent events are kept in flash and resent oldest first when Wi-Fi returns. When the buffer is full, telemetry is dropped before events.
- Retries use a growing delay so a down server is not flooded.
- The API marks a device **Offline** after 90 s without a heartbeat, queues a `device.connectivity` notification, and queues another when it reconnects. **Stale** applies to readings older than the agreed cutoff (*to agree*).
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

Still open:

- How the server links photos to their alarm event without an `event_id`. Proposed: the latest alarm event of the matching type from the same safe within a short window (for example 30 s).
- Photo storage on the VPS (volume or object storage), retention, and upload size limit.
- If the upload fails, whether the camera reports `camera.upload_failed` (an existing routing category) and how.
- Sending photos to Telegram changes the rule "messages never contain photos" (`api-contracts.md` section 7) and needs `sendPhoto` in the send queue. Design it when evidence ingestion is built.

## 7. How the dashboard gets updates

Start with polling from the web and mobile apps (for example every 10–30 s on pages with live data; *to agree*). Consider SSE later if polling cost or delay becomes a real problem. The device protocol does not change either way.

## 8. Effect on deployment

See also `api-contracts.md` section 8 (device connection) and section 9 (evidence upload).

- `/api/v1/device/*` must be reachable from the public internet over HTTPS, because an ESP32 cannot join Tailscale. The earlier staging design was Tailscale-only, so the reverse proxy needs a public route for device traffic (see `deployment.md`).
- Evidence uploads need storage on or near the VPS.

## 9. Notification categories

The Telegram catalogue (`database.md` section 2.9) keeps all six categories, including `environment.threshold`: the owner wants it kept even though there is no local temperature or humidity alarm. Still open:

- Which alarm maps to which category. Likely: shock → `motion.unexpected`, third failed access → `access.denied`, offline/online → `device.connectivity`, failed photo upload → `camera.upload_failed`. A forced door has no obvious category yet (`door.state_changed` is Off by default).
`environment.threshold` is checked by the **server** on the 60 s telemetry (decided 25 Nov 2026). The buzzer does not sound, and dashboard users cannot change the values:

| Reading | Notify when | Must last | Can notify again after |
|---|---|---|---|
| Temperature | above 45 °C | 2 readings in a row (about 2 min) | it drops below 40 °C |
| Humidity | above 80 % RH | 1 hour | it drops below 75 % RH |

These are starting values. The SHT31 sits in a closed box with the ESP32 and the solenoid, so it may read warmer than the room: record a day of normal readings on the real safe and adjust. If humidity notifications come too often in a room without air conditioning, raise the limit to 85 %; silica gel inside the safe is recommended.

## 10. Still open

1. Event code names and payload fields.
2. Heartbeat route shape and the Stale cutoff for readings.
3. Device token format and the registration screen in Settings / Device Connection (design under revision).
7. Safe PIN details: route, PIN data format, storage at rest, and the PIN screen (section 4.2).
4. Linking photos to events, photo storage, retention, and size limit (section 6).
5. Alarm-to-category mapping (section 9).
6. Polling interval for web and mobile.
