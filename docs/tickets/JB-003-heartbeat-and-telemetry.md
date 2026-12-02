# JB-003 — Heartbeat, telemetry, Offline and Stale

| Status | Who | Depends on |
|---|---|---|
| done | Agent + owner (migration) | JB-002 |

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
- 2026-11-30: status set to in-progress. Owner decisions before coding:
  - Two routes. `POST /api/v1/device/heartbeat` for both boards: `firmware_version`, `rssi_dbm`, optional `uptime_s` (accepted, not stored), optional `applied_config_version` (for JB-006, not stored yet); answers `{ "config_version": 0 }` until JB-006. `POST /api/v1/device/telemetry` for the ESP32 Controller only (the camera gets `403`): optional `occurred_at`, `temperature_c` and `humidity_pct` (each `null` when the SHT31 gives no valid reading), `door` `open`/`closed`, `lock` `locked`/`unlocked`; answers `204`. The field is `occurred_at`, not `measured_at`, as for events.
  - A body over 2 KB gets the new `413 payload_too_large`. Unknown fields are ignored.
  - Both boards raise `device.connectivity` separately; the detail line names the board. A `Belum terhubung` board never sends "reconnected": the state is kept in a new column `device_components.connectivity` (`not_connected`, `online`, `offline`). Revoke resets it to `not_connected`; Rotate leaves it. The status read uses it.
  - The offline sweep runs every 15 s and waits 90 s after the API starts. Each offline and each reconnect is sent exactly once; the state change and the queued message commit in one transaction.
  - Telemetry is kept 90 days, deleted by the existing cleanup job. No heartbeat history: only the latest values on `device_components`.
  - `GET /api/v1/settings/device-connection` gains `diagnostics: { last_telemetry_at, sensors_reporting, device_clock_synced }` for Master and Member: raw facts, which JB-011 turns into OK, Warning, or No data.
- 2026-11-30: code changed: `apps/api/prisma/schema.prisma` and migration `20261201000000_add_heartbeat_and_telemetry` (enums `device_connectivity`, `door_state`, `lock_state`; column `device_components.connectivity`, default `not_connected`; table `telemetry_readings` with indexes on `(component_id, received_at DESC)` and `received_at`; hand-written checks at the end: `temperature_c` −40 to 125, `humidity_pct` 0 to 100, `rssi_dbm` −127 to 0, `firmware_version` 1 to 32 characters). `services/device-telemetry.ts` (new): `recordHeartbeat` (stores `last_seen_at`, firmware, RSSI, sets `online`; only a board coming back from `offline` queues "<board> is back online."; the update requires an active key, so a Revoke that commits first wins), `recordTelemetry`, and `ConnectivityMonitor` (claims `online` boards with an active key and `last_seen_at` older than 90 s with a conditional update, then queues "<board> went offline (no heartbeat for 90 s)." with `occurred_at` = last heartbeat + 90 s, in the same transaction; one sweep at a time). `routes/device.ts`: the two routes, strict schemas (whole JSON numbers only, numeric strings refused), `occurred_at` refused with `422` when more than 5 min ahead of the server or before 2026-01-01. `lib/request.ts`: `readJsonBody` (415 for non-JSON, 413 from `Content-Length` or while streaming, so a chunked body is never read whole, 400 for broken JSON). `lib/errors.ts`: an `ApiError` thrown in a route's own parse hook keeps its status and code. `services/device-registry.ts`: `componentStatus` takes `connectivity`, Revoke resets it, `diagnostics` in the status read. `services/notifications.ts`: `enqueueEvent` takes an optional transaction. `services/cleanup.ts`: telemetry older than 90 days (by `received_at`). `index.ts`: the sweep every 15 s. Behaviour worth knowing: the body checks (415, 413, 400, and the schema's `422`) run before the device key check, so they reveal nothing and are not counted by the failed-key limit; the `occurred_at` range check runs after it. Online/Offline in the status read still follows the 90 s rule on `last_seen_at` (the sweep may lag by up to 15 s); the column decides only `not_connected`. Stale is not computed by the API: clients derive it from `last_telemetry_at` (JB-009, JB-011). Tests: `routes/device.test.ts` (new, no database), `services/device-telemetry.test.ts` (15 new database tests), `lib/device.test.ts` (one more test), `routes/device-connection.test.ts` (updated for `diagnostics` and `connectivity`).
- 2026-11-30: checks run: root `bun run lint` pass; `apps/api` `bun run typecheck` pass; `apps/api` `bun run build` pass; `apps/api` `bun run test` without `TEST_DATABASE_URL` 113 pass, 176 skip, 0 fail. **The database tests have not run**: the 15 new tests in `services/device-telemetry.test.ts` and the updated `routes/device-connection.test.ts`, because migration `20261201000000_add_heartbeat_and_telemetry` is not applied anywhere. The owner applies it to the dev and test databases (then staging) and runs the API tests with `TEST_DATABASE_URL`.
- 2026-11-30: docs updated: `api-contracts.md` (status, 2.1, section 4 heartbeat and telemetry contract, 8 and 8.1 diagnostics and the status rule, section 10 with `413`), `database.md` (status, section 1, 2.3, 2.4, ER sketch, questions 2 and 7), `device-communication.md` (status, 2, 3, 4.3, 5, 9, 10), `data-flow.md` (status, 3, 8), `architecture.md`, a dated note in `settings-device-connection-design-handoff.md` (Figma-derived text unchanged), `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`.
- 2026-11-30: status stays in-progress, not done: `docs/tickets/README.md` defines `done` as finished and verified, and the database tests have not run. Set it to `done` (here and in the index) once the owner has applied the migration and the API tests pass with `TEST_DATABASE_URL`. Not committed.
- 2026-11-30: the owner applied migration `20261201000000_add_heartbeat_and_telemetry` to the dev and test databases (`prisma migrate status` on `jagabox_test`: 6 migrations, up to date). `apps/api` `bun run test` with `TEST_DATABASE_URL` pointing at `jagabox_test`: 282 pass, 0 fail, including the 15 tests in `services/device-telemetry.test.ts`. Status set to done. Staging is not migrated yet.
- 2026-12-01: the owner applied the migration to staging.
