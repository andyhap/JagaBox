# JagaBox firmware

Arduino sketches for the two SmartSafe boards.

> [!WARNING]
> `esp32/esp32.ino` is an older draft. The final ESP32 Controller firmware from the hardware team is not in this repository yet. It uses a solenoid instead of the servo, a 6-digit PIN, opens with a card **or** the PIN, locks when the door closes (no lock button), and already sends heartbeats, telemetry, and events over HTTPS. The pin table and library list below describe the draft.

| Folder | Board | Status |
|---|---|---|
| `esp32/` | ESP32 DevKit V1 (ESP32 Controller) | Older draft in this repo (see the note above); the final firmware is connected to the API |
| `esp32-cam/` | AI-Thinker ESP32-CAM (OV2640) | Connected to the API: `/device/whoami`, 30 s `/device/heartbeat`, and 3-shot JPEG `/device/evidence` upload with PSRAM retry queue |

Each folder and sketch must keep the same name (`esp32/esp32.ino` and `esp32-cam/esp32-cam.ino`), because the Arduino IDE requires it.

## Board package and libraries

Uses the **esp32** board package by Espressif (`3.3.x`, tested with `3.3.12`):

- **ESP32 Controller (`esp32/`)** — board `ESP32 Dev Module` / `DOIT ESP32 DEVKIT V1`:
  - MFRC522 1.4.12
  - Adafruit SHT31 Library 2.2.2 (with Adafruit BusIO 1.17.4)
  - GFX Library for Arduino 1.6.9
  - ESP32Servo 3.2.1
- **ESP32-CAM (`esp32-cam/`)** — board `AI Thinker ESP32-CAM` (PSRAM enabled automatically; uses only libraries bundled with the Espressif ESP32 core: `esp_camera`, `WiFi`, `WiFiClientSecure`, `HTTPClient`, `Preferences`).

## TLS

How the boards connect over HTTPS, and the tests to run: `TLS.md`. The board package must be 3.3.12 or later.

**Known gap in `esp32-cam/esp32-cam.ino`:** the sketch trusts one root (`setCACert()` with ISRG Root X1) and has an `ALLOW_INSECURE_LAB` switch that allows plain HTTP and `setInsecure()`. `TLS.md` requires `NetworkClientSecure` with `useBuiltinCACertBundle()`, no single hand-picked root, never `setInsecure()`, and no plain HTTP. Behind Cloudflare the edge certificate can come from Google Trust Services, so ISRG Root X1 alone can break the uploads. Use the lab switch only on a local bench, never against the VPS.

## Create `secrets.h`

```sh
cp firmware/esp32/secrets.example.h firmware/esp32/secrets.h
cp firmware/esp32-cam/secrets.example.h firmware/esp32-cam/secrets.h
```

Replace every placeholder value. `secrets.h` is ignored by Git; never commit it, and never put real Wi-Fi passwords, Device Keys, PINs, or card UIDs in the `.ino` sketches:

1. Open the web dashboard at **Settings > Device Connection** as the Master account.
2. Click **Register** (once) to create the SmartSafe (`JB-SAFE-0001`).
3. Under **Device Provisioning**, click **Create** on **ESP32-CAM**, copy the one-time `jbx_dev_...` token, and paste it into `DEVICE_TOKEN` in `firmware/esp32-cam/secrets.h`.
4. Set `API_BASE_URL`:
   - **VPS / Staging (HTTPS):** `"https://your-domain/api/v1"` with `ALLOW_INSECURE_LAB 0` (verifies TLS against Let's Encrypt `ISRG Root X1` by default, or a custom `API_ROOT_CA_PEM`).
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
| LEDs | green D13, white D2 |
| Servo (lock) | D26, powered from a 5 V step-down, shared GND |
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
