# JagaBox firmware

Arduino sketches for the two SmartSafe boards.

| Folder | Board | Status |
|---|---|---|
| `esp32/` | ESP32 DevKit V1 (ESP32 Controller) | Connected to the API: `/device/whoami`, 30 s `/device/heartbeat`, 60 s `/device/telemetry`, `/device/events`, and Safe PIN sync through `/device/config` |
| `esp32-cam/` | AI-Thinker ESP32-CAM (OV2640) | Connected to the API: `/device/whoami`, 30 s `/device/heartbeat`, and 3-shot JPEG `/device/evidence` upload with PSRAM retry queue |

Each folder and sketch must keep the same name (`esp32/esp32.ino` and `esp32-cam/esp32-cam.ino`), because the Arduino IDE requires it.

## Board package and libraries

Uses the **esp32** board package by Espressif (`3.3.x`, tested with `3.3.12`):

- **ESP32 Controller (`esp32/`)** — board `ESP32 Dev Module` / `DOIT ESP32 DEVKIT V1`:
  - MFRC522 1.4.12
  - Adafruit SHT31 Library 2.2.2 (with Adafruit BusIO 1.17.4)
  - GFX Library for Arduino 1.5 or later (tested with 1.7.0)
  - The sketch is about 93% of the default 1.2 MB app partition. If the upload fails on size, pick **Tools > Partition Scheme > Minimal SPIFFS (1.9MB APP...)**.
- **ESP32-CAM (`esp32-cam/`)** — board `AI Thinker ESP32-CAM` (PSRAM enabled automatically; uses only libraries bundled with the Espressif ESP32 core: `esp_camera`, `WiFi`, `WiFiClientSecure`, `HTTPClient`, `Preferences`).

## TLS

How the boards connect over HTTPS, and the tests to run: `TLS.md`. The board package must be 3.3.12 or later.

Both sketches verify the server with the core's built-in CA bundle (`useBuiltinCACertBundle()`). Each also has an `ALLOW_INSECURE_LAB` switch, off by default, that allows plain HTTP and TLS without a certificate check. Use it only on a local bench, never against the VPS.

## Create `secrets.h`

```sh
cp firmware/esp32/secrets.example.h firmware/esp32/secrets.h
cp firmware/esp32-cam/secrets.example.h firmware/esp32-cam/secrets.h
```

Replace every placeholder value. `secrets.h` is ignored by Git; never commit it, and never put real Wi-Fi passwords, Device Keys, PINs, or card UIDs in the `.ino` sketches:

1. Open the web dashboard at **Settings > Device Connection** as the Master account.
2. Click **Register** (once) to create the SmartSafe (`JB-SAFE-0001`).
3. Under **Device Provisioning**, click **Create** on each board and copy its one-time `jbx_dev_...` token into `DEVICE_TOKEN`: the **ESP32 Controller** key into `firmware/esp32/secrets.h`, and the **ESP32-CAM** key into `firmware/esp32-cam/secrets.h`. Each board needs its own key.
4. In `firmware/esp32/secrets.h`, set `SAFE_PIN` (6 digits from 1 to 4, used until a Safe PIN is set from the web app) and `RFID_VALID_UIDS` (card UIDs as printed in the Serial Monitor). The sketch does not build without `SAFE_PIN`.
5. Set `API_BASE_URL` in both files:
   - **VPS / Staging (HTTPS):** `"https://your-domain/api/v1"` with `ALLOW_INSECURE_LAB 0` (verifies TLS with the core's built-in CA bundle).
   - **Local laptop bench test (before VPS is set up):** `"http://<LAPTOP_LAN_IP>:3000/api/v1"` with `ALLOW_INSECURE_LAB 1`, while running the API with `HOST=0.0.0.0`.

## Flash

### ESP32 Controller (`firmware/esp32/esp32.ino`)

1. Open `firmware/esp32/esp32.ino` in the Arduino IDE.
2. Select **DOIT ESP32 DEVKIT V1** and its USB port.
3. Upload. The Serial Monitor runs at `115200` baud.

### ESP32-CAM (`firmware/esp32-cam/esp32-cam.ino`)

1. Connect a USB-to-TTL adapter (3.3V logic, 5V power supply to `5V` and `GND`, TX→`U0R`/GPIO3, RX→`U0T`/GPIO1) or use an ESP32-CAM-MB programmer shield.
2. Short `IO0` to `GND` and press `RST` to enter download mode.
3. Open `firmware/esp32-cam/esp32-cam.ino` in the Arduino IDE, select **AI Thinker ESP32-CAM**, and upload.
4. Disconnect `IO0` from `GND` and press `RST`.
5. Open the Serial Monitor at `115200` baud. You can test the camera and server upload directly from the Serial Monitor without the main controller by sending (`Newline` or `Both NL & CR`):
   - `STATUS` — check Wi-Fi, PSRAM, NTP, and queued photo count
   - `WHOAMI` — verify the Device Key against `GET /api/v1/device/whoami`
   - `HEARTBEAT` — send an immediate heartbeat to `POST /api/v1/device/heartbeat`
   - `CAPTURE:PINTU`, `CAPTURE:GUNCANG`, or `CAPTURE:AKSES` — capture 3 VGA JPEGs and upload them to `POST /api/v1/device/evidence`

## Wiring

### ESP32 Controller (`esp32/`)

| Part | Pins |
|---|---|
| I2C (SHT31 `0x44`, MPU6050 `0x68`) | SDA D21, SCL D22 |
| SPI | SCK D18, MISO D19, MOSI D23 |
| RFID RC522 | SS D5, RST D27 |
| TFT GC9A01 | CS D32, DC D33, RST D14 |
| Reed switch | D4 |
| Buzzer | D25 |
| LEDs | green D13, white D2, red D12 (through a 220 Ω resistor to GND, never to 3V3: D12 is a strapping pin) |
| Solenoid lock (12 V, fail-secure) | D26 to the MOSFET module's signal input, shared GND. HIGH opens, LOW locks |
| Buttons 1 to 4 | D34, D35, D36 (VP), D39 (VN), each with an external 10k pull-up to 3V3 |
| ESP32-CAM (UART) | D17 (TX2) → camera GPIO14, camera GPIO15 → D16 (RX2), shared GND |

### ESP32-CAM (`esp32-cam/`)

| Signal | ESP32-CAM Pin | Connected To |
|---|---|---|
| UART RX | GPIO14 | ESP32 Controller D17 (TX2) |
| UART TX | GPIO15 | ESP32 Controller D16 (RX2) |
| Power | 5V & GND | Stable 5 V step-down (shared GND with ESP32 Controller) |
| Flash LED | GPIO4 (onboard) | Controlled by firmware during alarm capture (`USE_FLASH_LED`) |
| Status LED | GPIO33 (onboard, active LOW) | Blinks briefly on successful heartbeat |
