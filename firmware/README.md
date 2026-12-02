# JagaBox firmware

Arduino sketches for the two boards. `esp32/` is here now; `esp32-cam/` is still to be moved into the repository (ticket JB-007).

| Folder | Board | Status |
|---|---|---|
| `esp32/` | ESP32 DevKit V1 (ESP32 Controller) | Works locally, no server connection yet (JB-008) |
| `esp32-cam/` | ESP32-CAM | Not in the repository yet |

The folder and the sketch must keep the same name (`esp32/esp32.ino`), because the Arduino IDE requires it.

## Board package and libraries (ESP32 Controller)

Compiled on 2 Dec 2026 with the esp32 board package (Espressif) 3.3.12, board `esp32doit-devkit-v1`:

- MFRC522 1.4.12
- Adafruit SHT31 Library 2.2.2 (with Adafruit BusIO 1.17.4)
- GFX Library for Arduino 1.6.9
- ESP32Servo 3.2.1

## TLS

How the boards connect over HTTPS, and the tests to run: `TLS.md` (decided 3 Dec 2026). The board package must be 3.3.12 or later.

## Create `secrets.h`

```sh
cp firmware/esp32/secrets.example.h firmware/esp32/secrets.h
```

Replace every value. `secrets.h` is ignored by Git; never commit it, and never put the real PIN, card UIDs, Wi-Fi password, or Device Key in the sketch. The `change-me` placeholders match no PIN and no card, so an unedited copy cannot open the safe.

## Flash

1. Open `firmware/esp32/esp32.ino` in the Arduino IDE.
2. Select the ESP32 DevKit V1 board and its USB port.
3. Upload. The Serial Monitor runs at 115200 baud.

## Wiring (ESP32 Controller)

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
| ESP32-CAM (UART) | D17 (TX) → camera GPIO14, camera GPIO15 → D16 (RX) |
