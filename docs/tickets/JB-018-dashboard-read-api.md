# JB-018 — Dashboard read API (overview, telemetry, events, evidence)

| Status | Who | Depends on |
|---|---|---|
| done | Agent | JB-003, JB-004, JB-005 (all done); decisions in JB-009 |

## Goal

The API routes that the web and mobile screens of JB-009 read: overview, latest telemetry, the 24-hour trend, events, and evidence with its file and a Master-only delete. Part 1 of JB-009.

## Read first

- `docs/tickets/JB-009-dashboard-read-api.md` (section Decisions)
- `docs/system-design/api-contracts.md` sections 3 and 9
- `docs/system-design/device-communication.md` sections 3.1, 5, 7
- `docs/system-design/authorization.md`

## Before starting

Settled with the owner on 3 Dec 2026:

- The trend is the last 24 hours in 5-minute buckets (average, minimum, maximum), at most 288 points.
- No free-text search. A search box accepts only a reference ID: the first 8 hex characters of the row UUID, shown as `EVT-xxxxxxxx` for an event and `EV-xxxxxxxx` for a photo. No migration.
- Time range presets: 24 hours, 7 days, 30 days (default), 90 days.
- Photo files go through an authorized proxy route. The storage key is never returned.
- Delete: Master only, permanent, recorded in the audit log (`evidence.deleted`, target the acting Master, like the other device settings entries). No schema change.

## Scope

- `GET /api/v1/smartsafe/overview`, `GET /api/v1/smartsafe/telemetry/latest`, `GET /api/v1/smartsafe/telemetry/trend`.
- `GET /api/v1/smartsafe/events` with range, severity, code, source, and reference filters, and cursor pages.
- `GET /api/v1/smartsafe/evidence` with range, reason, and reference filters, cursor pages, and a summary (photos in range, photos linked to an event, upload failures in the last 24 hours).
- `GET /api/v1/smartsafe/evidence/{id}`, `GET /api/v1/smartsafe/evidence/{id}/file`, `DELETE /api/v1/smartsafe/evidence/{id}`.
- Tests for every route, including Member access, the Master-only delete, and CSRF on delete.

## Out of scope

- The screens (JB-019 to JB-022).
- Alerts as a separate resource: alerts are a filter of events.

## Acceptance criteria

- Master and Member read every route; only the Master deletes. A signed-out caller gets 401.
- Stale: the latest reading is marked stale after 3 minutes.
- No route returns a storage key, a Device Key, an RFID identifier, or PIN data.
- The file route answers `image/jpeg` with an ETag and `304` on a match, and 404 for a deleted or missing photo.

## Verify

- `bun run lint`, API `bun run typecheck`, `bun run build`.
- API `bun run test` with `TEST_DATABASE_URL` pointing at the local `_test` database.

## Docs to update

- `api-contracts.md` section 3 (replace the proposal), `authorization.md`, `database.md` notes, `CHECKLIST.md`, `docs/DOCUMENTATION-UPDATE.md`, this ticket and JB-009.

## Log

- 2026-12-03: ticket created from JB-009; decisions settled with the owner; work started.
- 2026-12-03: done. Files: `apps/api/src/services/dashboard.ts` and `apps/api/src/routes/smartsafe.ts` (new), `src/lib/audit.ts` (`evidence.deleted`), `src/index.ts`, tests `src/routes/smartsafe.test.ts` (13 database tests). No schema change, no migration. Checks (agent): root `bun run lint` pass; API `bun run typecheck` pass; API `bun run build` pass; API `bun run test` with `TEST_DATABASE_URL` to the local `jagabox_test` database: 498 pass, 0 fail across 18 files (the new file 13 pass). Not checked against a real board.
