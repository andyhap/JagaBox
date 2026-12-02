# JB-007 — Move the firmware into the repository

| Status | Who | Depends on |
|---|---|---|
| ready | Hardware team | — |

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
