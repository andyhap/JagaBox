# JB-004 — Device events and their notifications

| Status | Who | Depends on |
|---|---|---|
| done | Agent + owner (migration) | JB-001, JB-002, JB-003 |

## Goal

Receive access, alarm, and door events from the ESP32, store them once, and send the right ones to Telegram. Also send the server-side temperature and humidity notifications.

## Read first

- `docs/system-design/device-communication.md` sections 3, 3.1, 5, and 9
- `docs/system-design/architecture.md` section 6.1 (fixed alarm and access rules)
- `docs/system-design/database.md` section 2.5 (`Event`) and sections 2.9–2.10
- `apps/api/src/services/notifications.ts` (`enqueueEvent`) and `apps/api/src/lib/notification-messages.ts`

## Before starting

- Agree the event table schema and the payload fields per event code; write them into `api-contracts.md` section 4 first.
- Agree a retention period for events (not decided yet).

## Scope

- `POST /api/v1/device/events` for the codes in section 3.1: `access.granted`, `access.denied`, `alarm.access_failed`, `alarm.door_forced`, `alarm.shock`, `alarm.cleared`, `door.opened`, `door.closed`. Reject unknown codes.
- Idempotency on `event_id`: a repeated event is accepted and ignored.
- Store severity from the catalogue (Info / Warning / Critical), `occurred_at` when present, and `received_at`.
- Call `enqueueEvent` with the mapped category from section 3.1. `access.denied` alone never notifies.
- Server-side environment check on telemetry from JB-003: above 45 °C for 2 readings in a row (re-arm below 40 °C); above 80 % RH for 1 hour (re-arm below 75 %); queues `environment.threshold` once per crossing.
- Message detail lines stay short and safe: no RFID identifiers, no PIN digits.

## Out of scope

- Photos (JB-005).
- Showing events in the apps (JB-009).

## Acceptance criteria

- Each catalogue event is stored once even when sent twice.
- Only the mapped events queue a Telegram message, honoring the Master's routing switches.
- Temperature and humidity notifications fire once per crossing and re-arm as specified.
- Tests cover every code, the mapping, idempotency, and both environment limits.

## Verify

- API tests with `TEST_DATABASE_URL`, `bun run typecheck` in `apps/api`, lint.

## Docs to update

- `api-contracts.md` sections 2.1 and 4, `database.md` section 2.5, `data-flow.md` section 4 (device events now reach the queue), `architecture.md` section 1.1 status, `CHECKLIST.md`.

## Log

- 2026-11-25: ticket created.
- 2026-11-30: JB-003 is done, so every dependency is done and this ticket is ready.
- 2026-11-30: status set to in-progress. Owner decisions before coding:
  - `POST /api/v1/device/events`, ESP32 Controller only (the camera gets `403`), one event per request, `204` for a new event and for a repeat. Body `{ event_id, code, occurred_at?, payload? }`: `event_id` 1 to 64 characters from `[0-9A-Za-z._:-]`, unique per board (the firmware should use a ULID); `code` one of the eight device codes in `device-communication.md` section 3.1.
  - Payload per code: `access.denied` requires `method` `rfid` or `pin`; `alarm.access_failed` and `alarm.cleared` take an optional `method`; `alarm.shock` an optional `peak_g` from 0 to 16; other codes take none. Unknown payload keys are dropped and never stored; an empty payload is stored as `null`.
  - An implausible `occurred_at` (more than 5 min ahead of the server or before 2026-01-01) is stored as `NULL`, not refused with `422`. This differs from telemetry on purpose, so a buffered event is never lost to a bad clock. A malformed `occurred_at` still gets `422`. A payload that is not an object gets `422` after the device key check, because Elysia's object schemas would coerce a string or an array instead of refusing it.
  - Table `device_events` (names approved), enum `event_severity`, `UNIQUE(component_id, device_event_id)`, index `(received_at DESC, id DESC)`; new columns `device_components.temperature_alerted_at` and `humidity_alerted_at`.
  - Events are kept 365 days, deleted by the existing cleanup job.
  - The server's own events are stored as rows with `device_event_id` and `payload` `null`: `device.offline` and `device.online` (from the JB-003 sweep and heartbeat transitions, in the same transaction), `environment.temperature_high`, and `environment.humidity_high`. Both environment codes queue the `environment.threshold` category named in the scope.
  - Environment rules: above 45 °C for 2 valid readings in a row notifies, re-armed below 40 °C; above 80 % RH for a run of at least 60 min notifies, re-armed below 75 %. Comparisons are strict; `null` readings are skipped (a single `null` between hot readings does not break the run); a gap of more than 3 min between valid readings breaks a run; runs use the server clock (`received_at`). The alert is claimed and the event stored even when routing or Telegram is off.
  - Detail lines as in `apps/api/src/lib/event-catalogue.ts`, never an RFID UID or PIN digits. `access.denied` never notifies alone.
  - Firmware retry rule, to document for JB-008: `2xx` removes the event from the buffer; `400`, `413`, `415`, `422` drop it; `401`, `429`, `5xx`, and network errors keep it and retry with backoff; `403` means the wrong board key.
- 2026-11-30: code changed: `apps/api/prisma/schema.prisma` and migration `20261202000000_add_device_events` (enum `event_severity`; columns `device_components.temperature_alerted_at` and `humidity_alerted_at`; table `device_events` with `component_id` → `device_components` `ON DELETE RESTRICT`, nullable `device_event_id`, `code` text, `severity`, nullable JSONB `payload`, nullable `occurred_at`, `received_at`; the unique index and the newest-first index above; hand-written check `char_length(device_event_id) BETWEEN 1 AND 64`). `lib/event-catalogue.ts` (new): the eight device codes and four server codes with severity and category, the payload rules (`parseEventPayload`), the environment limits, and the detail lines. `services/device-events.ts` (new): `recordDeviceEvent` (insert that skips duplicates, then `enqueueEvent` in the same transaction only for a new event with a category) and `recordServerEvent` (row and message inside the caller's transaction). `routes/device.ts`: the events route, its schema, and `parseDeviceTime` (null for an implausible time instead of `422`; telemetry keeps refusing it). `services/device-telemetry.ts`: the heartbeat and the Offline sweep now go through `recordServerEvent`; `recordTelemetry` stores the reading and runs `checkEnvironment` in one transaction (latest valid readings by `received_at`, conditional claim of the alert column, clear on re-arm). `services/cleanup.ts`: events older than 365 days by `received_at`. Tests: `services/device-events.test.ts` (new, 23 database tests), `routes/device.test.ts` (events route, no database), `services/device-telemetry.test.ts` and `routes/device-connection.test.ts` (updated). Behaviour worth knowing: a repeat with a different code or payload is ignored, the first stored wins; the message time is `occurred_at` when stored, otherwise `received_at`; `notification_deliveries` has no foreign key to the event.
- 2026-11-30: migration applied by the agent, an exception to the rule in `docs/tickets/README.md` that agents never apply migrations: the owner explicitly allowed the agent to apply this ticket's migration to the **local** dev and test databases. Applied with `bun run db:migrate:deploy`; `prisma migrate status`: 7 migrations, up to date on `jagabox_dev` and `jagabox_test`. Staging is not migrated; the owner applies it there.
- 2026-11-30: checks run: root `bun run lint` pass; `apps/api` `bun run typecheck` pass; `apps/api` `bun run build` pass; `apps/api` `bun run test` without `TEST_DATABASE_URL` 160 pass, 200 skip, 0 fail; with `TEST_DATABASE_URL` pointing at `jagabox_test` 352 pass, 0 fail, including the 23 database tests in `services/device-events.test.ts`.
- 2026-11-30: docs updated: `api-contracts.md` (status, 2.1, section 4 with the new 4.2.1 Events, the firmware retry rule, the server's Offline/reconnect and temperature/humidity messages, the end of 4.2, 7.4, section 10 with `413` and `415` for events; the old illustrative event body with `device_id` removed), `database.md` (status with seven migrations, section 1, 2.3, 2.4, 2.5 rewritten, 2.11, ER sketch, questions 3 and 8), `device-communication.md` (status, decisions table, 2, 3, 3.1, 4.3 NTP check wording, 5, 9, 10), `data-flow.md` (status, 2.1, 3, 4, 8), `architecture.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`, a dated note in `settings-device-connection-design-handoff.md` (Figma-derived text unchanged), and `docs/tickets/README.md`.
- 2026-11-30: status set to done (here and in the index): the code is verified and the database tests pass. JB-005 depends only on this ticket and is now `ready`; JB-009 stays `blocked` on JB-005 and the design revisions. Staging is not migrated yet. Not committed.
- 2026-12-01: the owner applied the migration to staging.
