# Device Communication (PARTLY DECIDED)

**Status:** Partly decided. The project owner decided on 25 Nov 2026: HTTPS from the device to the API, a normal Wi-Fi connection, and device tokens flashed into the firmware (section 4). Everything else is still a PROPOSAL. Drafted on 25 Nov 2026 for the team discussion of the open P1 items "ESP32 → API and ESP32 → ESP32-CAM transport and authentication" and "polling / SSE / WebSocket, heartbeat, stale/offline cutoffs" (`architecture.md` section 9, `CHECKLIST.md` section 4.2). Nothing here is implemented yet. Parts marked PROPOSAL do not override a TBD in another document until they are agreed and the documents are updated.

Do not implement device routes, firmware, or schema from the PROPOSAL parts alone. Values marked *to agree* are placeholders for the team to choose.

Decided on 25 Nov 2026 by the project owner:

| Topic | Decision |
|---|---|
| Transport | HTTPS `POST` from the ESP32 and ESP32-CAM to the API (section 2). No MQTT or WebSocket. |
| Network | Normal 2.4 GHz Wi-Fi (home, office, or a phone hotspot). No cellular backup. |
| Firmware | Arduino framework. The firmware already exists outside this repository and has no server connection yet. |
| Device token delivery | Written in a local `secrets.h` and flashed over USB (section 4.1). No setup portal. |

## 1. Constraints this proposal starts from

These are confirmed elsewhere in `docs/system-design/`:

- ESP32 is the main controller; ESP32-CAM is a separate camera board.
- Physical access never depends on the server or the internet. A valid RFID credential triggers the solenoid locally.
- The server never commands the safe. Remote unlock from the dashboard or the mobile app is out of scope (removed by the owner on 5 Nov 2026).
- Web, API, and PostgreSQL run on one VPS behind a reverse proxy with HTTPS.
- The Telegram catalogue already has a `device.connectivity` category (device offline / reconnected).

Because the server only receives reports and never sends commands, the device always starts the connection. This also fits the usual network: the safe sits on a home or office Wi-Fi behind NAT, where the VPS cannot reach it.

## 2. Transport: HTTPS from the device to the API (DECIDED)

```text
ESP32 (Wi-Fi, behind NAT)
  └─ HTTPS POST ─▶ https://<public domain>/api/v1/device/...  (reverse proxy, public)
                      └─▶ Bun + Elysia API ─▶ PostgreSQL ─▶ Telegram queue
ESP32-CAM
  └─ HTTPS POST photo (multipart) ─▶ /api/v1/device/evidence
Web / mobile ◀─ polling the API (SSE later if needed)
```

- The firmware uses the standard `HTTPClient` with `WiFiClientSecure` and verifies the server certificate against the Let's Encrypt root CA (ISRG Root X1) built into the firmware. No plain HTTP and no `setInsecure()` outside a lab bench.
- The device routes are the proposed ones in `api-contracts.md` section 4: `POST /api/v1/device/telemetry`, `/events`, `/evidence`, plus a heartbeat route (*to agree*: a separate `/device/heartbeat` or part of telemetry).

### Why not MQTT or WebSocket

MQTT and WebSocket pay off when the server must push commands to the device. JagaBox has no server-to-device command, and MQTT would add a broker (for example Mosquitto) to run, secure, and back up on the VPS. HTTPS reuses the existing API, reverse proxy, validation, and logging. Revisit this only if a server-to-device feature is approved later.

## 3. What the device sends

| Message | When | Content |
|---|---|---|
| Heartbeat | every 30–60 s (*to agree*) | device alive, firmware version, Wi-Fi RSSI, uptime |
| Telemetry | every N s (*to agree* with the alarm table) | SHT31 temperature/humidity, door state, other readings |
| Event | when it happens | event code from the official catalogue, `event_id`, `occurred_at`, small payload |
| Evidence | when the camera is triggered | JPEG from ESP32-CAM, with the `event_id` it belongs to |

Example event body (illustrative; field names *to agree*):

```json
{
  "event_id": "01JDX3Z7K8Q2M5N4P6R8S0T2V4",
  "code": "access.denied",
  "occurred_at": "2026-11-25T07:12:30Z",
  "payload": { "method": "rfid" }
}
```

- `event_id` is generated on the device (for example a ULID or a counter plus the device ID) and is the idempotency key: the API ignores a repeat, so retries never create duplicates.
- `occurred_at` comes from the device clock, synchronized with NTP after Wi-Fi connects. The API also stores its own `received_at` (`database.md` sections 2.4 and 2.5).
- Event codes and severities come from the official event catalogue, which is still open. Raw RFID identifiers are never sent.

## 4. Device identity and authentication

Decided: each board has its own token, delivered as in section 4.1. The rest of this section is a PROPOSAL.


- Each board (the ESP32 and the ESP32-CAM) is a separate registered device with its own secret token, created when the Master registers it in Settings / Device Connection. The token is shown once and flashed into the board's configuration.
- The device sends it as `Authorization: Bearer <device token>` over HTTPS. The API stores only a hash, like session tokens, and never logs the raw value.
- A device token can only write data for its own device. It cannot read anything or call user routes; user sessions cannot call device routes.
- The Master can revoke a device token and issue a new one.
- Device routes get their own rate limit and strict payload validation with size limits; evidence uploads have a maximum file size (*to agree*).
- *To agree:* whether a per-request signature (HMAC with a timestamp) is worth adding on top of TLS. Proposed default: no, Bearer over verified TLS is enough for this project.

### 4.1 Getting the token onto the board (DECIDED)

The token, Wi-Fi credentials, and API address are compiled into the firmware from a local header and flashed over USB:

```cpp
// secrets.h: never committed; the repository keeps only secrets.example.h
#define WIFI_SSID     "your-wifi-name"
#define WIFI_PASS     "your-wifi-password"
#define API_BASE_URL  "https://your-domain/api/v1"
#define DEVICE_TOKEN  "paste-the-token-shown-once-here"
```

- `secrets.h` is ignored by Git. When firmware enters this repository, add it to `.gitignore` together with a `secrets.example.h` that holds placeholders only.
- Changing the Wi-Fi network, the server address, or the token means editing `secrets.h` and flashing again. The owner chose this for simplicity; a Wi-Fi setup portal (for example the WiFiManager library) was considered and not chosen.
- Revoking a token on the server stops that board at once, even before it is reflashed.

## 5. When the connection fails

- The safe keeps working locally: access, alarm, buzzer, and display do not wait for the server.
- Events that fail to send are queued on the device (flash) and resent when the connection returns, oldest first. The queue has a maximum size (*to agree*); when it is full the oldest telemetry is dropped first, never events.
- Retries use a growing delay so a down server is not flooded.
- The API marks a device **Offline** after about three missed heartbeats (*to agree*: for example 3 × 60 s), queues a `device.connectivity` notification, and queues another when it reconnects. **Stale** applies to readings older than the agreed cutoff.

## 6. ESP32 and ESP32-CAM

Proposed simplest path:

- ESP32 triggers the camera through one GPIO line and sends the `event_id` over UART.
- ESP32-CAM takes the photo and uploads it itself with its own device token, so the main controller never carries image data.
- If the upload fails after its retries, the camera reports `camera.upload_failed` (an existing routing category) when it can.

*To agree:* the trigger policy (which events take a photo), image size and quality, and the storage location (`architecture.md`, evidence storage is TBD).

## 7. How the dashboard gets updates

Start with polling from the web and mobile apps (for example every 10–30 s on the pages that show live data; *to agree*). Consider SSE later if polling cost or delay becomes a real problem. The device protocol does not change either way.

## 8. Effect on deployment

See also `api-contracts.md` section 8 (device connection) and section 9 (evidence upload).

- `/api/v1/device/*` must be reachable from the public internet over HTTPS, because an ESP32 cannot join Tailscale. The earlier staging design was Tailscale-only, so the reverse proxy needs a public route for device traffic (see `deployment.md`).
- Evidence uploads need storage on or near the VPS (volume or object storage), which is still open.

## 9. Decisions needed from the team

1. ~~Transport~~: decided, HTTPS (section 2).
2. ~~How a token reaches the board~~: decided, flashed `secrets.h` (section 4.1). Still open: the token format and the registration screen in Settings / Device Connection, whose design is under revision.
3. Heartbeat interval, telemetry interval, and the offline/stale cutoffs.
4. Event catalogue and payload fields (blocked on the official alarm table).
5. ESP32 ↔ ESP32-CAM link and camera trigger policy.
6. Evidence size limit and storage.
7. Polling interval for web and mobile.

After the team agrees, move the decided parts into `architecture.md`, `data-flow.md`, `api-contracts.md`, and `database.md`, and mark this document as superseded or update its status.
