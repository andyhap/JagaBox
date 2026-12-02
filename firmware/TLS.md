# TLS guide for the boards

How the ESP32 Controller and the ESP32-CAM connect to the JagaBox API over HTTPS. The decisions come from the project owner on 3 Dec 2026 and are recorded in `docs/system-design/device-communication.md` section 2. The firmware work is ticket JB-008.

Nothing here has been tested on a board yet. Every measurement below is still pending.

## Rules

- Arduino-ESP32 core (esp32 board package by Espressif) **3.3.12 or later**, the same version for both boards.
- Use `NetworkClientSecure` with `useBuiltinCACertBundle()`. This is the core's built-in Mozilla FULL CA bundle.
- TLS 1.2 or later, with hostname verification on. The boards negotiate TLS 1.2.
- Never call `setInsecure()`, not even for a quick test. Never use plain HTTP.
- Do not pin a leaf or intermediate certificate, and do not use `setCACert()` with a single root. The server sits behind a CDN whose certificate authority can change when the certificate is renewed. The full bundle covers the CAs the CDN may switch to (Let's Encrypt, Google Trust Services, GlobalSign, SSL.com).
- Connect by hostname (the URL from `API_BASE_URL`), never by IP address.
- Sync the clock with NTP before the first HTTPS request. Certificate dates and `occurred_at` both need it.
- The host name, Wi-Fi details, and Device Key go only in `secrets.h`, which Git ignores. Never print the Device Key to Serial.
- Firmware updates, including updates to the CA bundle, go through OTA. The OTA design is still part of JB-008.

## Setup

1. In the Arduino IDE Boards Manager, install the **esp32** package by Espressif at version **3.3.12 or later**.
2. Make the build fail on an older core. Put this near the top of each sketch:

   ```cpp
   #include <esp_arduino_version.h>
   #if ESP_ARDUINO_VERSION < ESP_ARDUINO_VERSION_VAL(3, 3, 12)
   #error "JagaBox needs the esp32 core 3.3.12 or later (useBuiltinCACertBundle)"
   #endif
   ```

3. Record the core version and every library version in `firmware/README.md` when a sketch changes.

## Connection pattern

This is an illustration, not the final firmware code:

```cpp
#include <WiFi.h>
#include <NetworkClientSecure.h>
#include <HTTPClient.h>
#include "secrets.h"

void syncClock() {
  configTime(0, 0, "pool.ntp.org");
  struct tm now;
  while (!getLocalTime(&now)) { delay(200); }   // setup() only, never in the main loop
}

int whoami() {
  NetworkClientSecure client;
  client.useBuiltinCACertBundle();               // Mozilla FULL bundle, hostname check on
  HTTPClient http;
  http.begin(client, String(API_BASE_URL) + "/device/whoami");
  http.addHeader("Authorization", String("Bearer ") + DEVICE_TOKEN);
  int code = http.GET();                         // expect 200
  http.end();
  return code;
}
```

In the real firmware, HTTPS requests run in their own FreeRTOS task or a send queue, so the keypad, reed switch, and MPU6050 keep being read (`device-communication.md` section 2).

## Tests

Run every test on both boards. Report the results in the JB-008 Log. Leave the host name and the Device Key out of the report.

### Must succeed

| Test | Expected |
|---|---|
| `GET <API_BASE_URL without /api/v1>/health` | `200`, body with `"status":"ok"` |
| `GET <API_BASE_URL>/device/whoami` with the board's own key | `200`, JSON with the right `kind` (`esp32` or `esp32_cam`); never an HTML challenge page |
| `GET https://badssl.com/` | succeeds (the bundle works for a normal site) |

### Must fail

| Test | Expected |
|---|---|
| `https://wrong.host.badssl.com/` | fails: the hostname does not match the certificate |
| `https://self-signed.badssl.com/` | fails: the certificate is not trusted |
| `https://untrusted-root.badssl.com/` | fails: the root is not in the bundle |
| `https://expired.badssl.com/` | fails: the certificate has expired (with the clock synced) |
| No `useBuiltinCACertBundle()` and no CA set | fails before the handshake |

Use badssl.com for the hostname test. Connecting to the server by IP address also fails, but usually because the CDN refuses a connection without a host name, which proves nothing about the hostname check.

As information only, try one request without NTP and note what happens.

### Measure and report

| What | How | Why |
|---|---|---|
| Core version | Boards Manager, or `ESP_ARDUINO_VERSION_STR` | must be 3.3.12 or later |
| Compiled size of each sketch | the IDE's "Sketch uses … bytes" line | the ESP32 Controller must fit an OTA slot of Minimal SPIFFS (about 1.9 MB). The ESP32-CAM partition with OTA is still to be chosen. |
| Free internal heap | `ESP.getFreeHeap()` and `ESP.getMinFreeHeap()` before, during, and after a request | the TLS handshake takes roughly 35–50 KB (an estimate) |
| ESP32-CAM: free internal heap while the camera and TLS run together | as above, around a photo upload of about 300 KB, 2–3 photos one after another | the camera frame lives in PSRAM, but TLS needs internal RAM |
| Handshake and upload time | `millis()` around `GET` and `POST` | sets the timeouts (start with 15–20 s for a photo) |
| Brownouts or resets | Serial log | the ESP32-CAM needs a stable 5 V supply |

## Partitions (not final)

- **ESP32 Controller:** the default scheme allows an app of 1.25 MB, which is likely too small once Wi-Fi and TLS are added. The proposal is **Minimal SPIFFS** (about 1.9 MB per app slot, with OTA). Choose it only after the compiled size fits.
- **ESP32-CAM:** the board default `huge_app` (3 MB app) has **no OTA slot**, so it cannot be the final choice. Measure the CAM firmware first, then compare OTA partition schemes for 4 MB flash.

## Server side

- The CDN zone must allow TLS 1.2 (its minimum TLS version must not be 1.3). The project owner checks this in the zone settings; it is not verified yet.
- To compare from a computer outside the VPN:

  ```sh
  openssl s_client -connect <host>:443 -servername <host> -showcerts </dev/null   # chain, Verify return code: 0
  openssl s_client -connect <host>:443 -servername <host> -tls1_2 </dev/null      # must succeed: this is what the boards use
  ```
