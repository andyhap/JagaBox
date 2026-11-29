# JB-003 — Heartbeat, telemetry, Offline and Stale

| Status | Who | Depends on |
|---|---|---|
| ready | Agent + owner (migration) | JB-002 |

## Goal

Receive heartbeats and telemetry from the boards, track whether the safe is online, and notify the Telegram group when it goes offline or comes back.

## Read first

- `docs/system-design/device-communication.md` sections 3, 4.2 (the heartbeat answer carries the config version), 5, and 7
- `docs/system-design/database.md` section 2.4 (`TelemetryReading`)
- `apps/api/src/services/notifications.ts` (`enqueueEvent`) and `apps/api/src/services/cleanup.ts`

## Before starting

- Agree the exact payload fields and whether the heartbeat is its own route (`POST /api/v1/device/heartbeat`) or part of telemetry. Write the agreed shape into `device-communication.md` and `api-contracts.md` section 4 before coding.
- Agree a retention period for telemetry rows (not decided yet).
- Include what the Device Diagnostics checks need (`device-communication.md` section 4.3): firmware version and RSSI in the heartbeat, the applied config version, a way to tell a valid SHT31 reading from a missing one, and whether the device time came from NTP.

## Scope

- Heartbeat route: updates `last_seen_at`, stores firmware version and RSSI, answers with the current config version (used later by JB-006; can be a constant until then).
- Telemetry route: temperature, humidity, door state, lock state, with `occurred_at` (optional, from NTP) and server `received_at`. Strict validation and size limits.
- A periodic check (alongside the existing worker) that marks a device Offline after 90 s without a heartbeat and queues `device.connectivity` when it goes offline and when it comes back. No repeated notifications while it stays offline.
- Telemetry cleanup as agreed.

## Out of scope

- Temperature and humidity notifications (JB-004).
- Dashboard read routes (JB-009).

## Acceptance criteria

- A heartbeat keeps the device online; 90 s of silence produces exactly one offline notification, and the next heartbeat exactly one reconnect notification.
- Telemetry with a missing `occurred_at` is stored with `received_at` only.
- Tests cover validation, the offline/online transitions, and authentication through the JB-002 guard.

## Verify

- API tests with `TEST_DATABASE_URL`, `bun run typecheck` in `apps/api`, lint.

## Docs to update

- `api-contracts.md` sections 2.1 and 4, `database.md` section 2.4, `device-communication.md` if a detail changed, `CHECKLIST.md`.

## Log

- 2026-11-25: ticket created.
- 2026-11-30: JB-002 is done, so this ticket is ready. Open point from JB-002 to settle first: which board going Offline raises `device.connectivity`, and a `Belum terhubung` board must not send "reconnected" (`device-communication.md` section 10).
