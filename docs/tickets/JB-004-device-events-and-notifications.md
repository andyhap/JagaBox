# JB-004 — Device events and their notifications

| Status | Who | Depends on |
|---|---|---|
| ready | Agent + owner (migration) | JB-001, JB-002, JB-003 |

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
