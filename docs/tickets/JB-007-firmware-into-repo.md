# JB-007 — Move the firmware into the repository

| Status | Who | Depends on |
|---|---|---|
| in-progress | Hardware team | — |

## Goal

Put the existing Arduino firmware for both boards under version control next to the server code, without leaking Wi-Fi passwords, tokens, or the real PIN.

## Read first

- `docs/system-design/device-communication.md` sections 4.1 and 6
- `docs/system-design/architecture.md` section 6.1
- `PROJECT_STRUCTURE.md` (planned `firmware/esp32/` and `firmware/esp32-cam/`)

## Before starting

- Decide the build tool: Arduino IDE sketches as they are, or PlatformIO (`platformio.ini` pins board and library versions, which helps other laptops build the same thing).

## Scope

- `firmware/esp32/` (main controller) and `firmware/esp32-cam/` (camera), each buildable on its own.
- `secrets.h` in `.gitignore`; a committed `secrets.example.h` with placeholders only (Wi-Fi name and password, API base URL, device token, default PIN).
- A short `firmware/README.md`: board types, libraries and versions, wiring summary (UART D17 → GPIO14, GPIO15 → D16), how to create `secrets.h`, and how to flash.
- Remove any real secret from the code before the first commit, including the Telegram Bot Token if the camera sketch still has it.

## Out of scope

- Behavior changes (JB-008).

## Acceptance criteria

- A fresh clone plus a filled-in `secrets.h` builds both boards.
- `git grep` finds no Wi-Fi password, token, Bot Token, or real PIN.

## Verify

- Build both sketches; run `git status` to confirm `secrets.h` is ignored.

## Docs to update

- `PROJECT_STRUCTURE.md`, `README.md` (firmware section), `device-communication.md` decisions table, `CHECKLIST.md`.

## Log

- 2026-11-25: ticket created.
- 2026-12-02: the ESP32 Controller sketch is in `firmware/esp32/esp32.ino`, with its PIN and card UIDs moved to the Git-ignored `secrets.h`; `secrets.example.h` and `firmware/README.md` added. No behavior change. The sketch compiles (versions in `firmware/README.md`); not flashed to a board. Still open: the build tool decision and the ESP32-CAM sketch.
- 2026-12-02: the first pushed firmware commit (`fd89f32`, branches `Hardware` and `feat/hardware-firmware`) contained a PIN and two card UIDs. If they are real, change the PIN and replace the cards.
- 2026-12-02: differences from `architecture.md` section 6.1 found in the sketch, not changed here (JB-008 or an owner decision): a card alone or a PIN alone opens the safe instead of card then PIN; any button locks it manually; a servo replaces the solenoid; green and white LEDs replace the RGB LED; the camera command is `CAPTURE` without a reason; the PIN has 4 digits; each button press is logged to Serial, which reveals the PIN digits. Buttons use GPIO34 to GPIO39, which have no internal pull-up, so the `INPUT_PULLUP` item in JB-008 cannot apply to them.
- 2026-12-03 (earlier): the owner confirmed that the PIN and card UIDs in `fd89f32` are intentional demo values, not real credentials, so no PIN or card change is needed for them. Real values go only in `secrets.h` or NVS.
- 2026-12-03: the hardware team's AI-Thinker ESP32-CAM sketch is in `firmware/esp32-cam/` (`esp32-cam.ino`, `secrets.example.h`, no Telegram Bot Token), and `firmware/esp32/esp32.ino` sends `CAPTURE:PINTU|GUNCANG|AKSES` over UART. Taken from branch `feat/hardware-firmware` (commit `cfdb0d9`) onto current `main`, firmware folder only: that branch's own Camera & Evidence API, web, and mobile changes were left out, because `main` already has them from JB-018, JB-021, and JB-022 (its evidence routes clash with `/api/v1/smartsafe/evidence`). Not compiled here (no `arduino-cli` on this machine), not flashed. No secret found with `git grep`. Still open before `done`: the Arduino IDE or PlatformIO decision, and compiling and flashing both sketches on the boards.
