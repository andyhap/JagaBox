# JB-002 — Device registry and device tokens

| Status | Who | Depends on |
|---|---|---|
| done | Agent + owner (migration) | — |

## Goal

Let the API know the safe's two boards (ESP32 and ESP32-CAM) and authenticate them with per-board tokens, as the base for every device route.

## Read first

- `docs/system-design/device-communication.md` sections 1, 2, 4, 4.1, and 4.3 (the Device Connection page)
- `docs/design/handoffs/settings-device-connection-design-handoff.md` (Figma node `65:1823`)
- `docs/system-design/database.md` section 2.3 (`Device`) and the session-token pattern in section 2.1.1
- `docs/system-design/authorization.md` (device routes versus user routes)
- `docs/system-design/authentication.md` (how session tokens are hashed)
- Existing code: `apps/api/src/lib/session-token.ts`, `apps/api/src/lib/session-guard.ts`, `apps/api/scripts/create-master.ts`

## Before starting

- Registration happens on the Settings / Device Connection page (`device-communication.md` section 4.3), not through a CLI command. The Figma design and handoff now exist; use the handoff as the UI source of truth.
- The owner decided the open points on 30 Nov 2026 (see Scope and Log). Agree the exact column and route names with the owner before writing the migration.

## Scope

- Prisma schema (`database.md` section 2.3), three parts; the owner creates and applies the migration:
  - The SmartSafe: one row with the Device ID (`JB-SAFE-` + 4-digit sequence number, generated on Register), a display name, and timestamps.
  - Components: one permanent row per kind (`esp32`, `esp32_cam`) linked to the SmartSafe, with `last_seen_at`, firmware version, and RSSI (filled by JB-003).
  - Device Keys: token hash (SHA-256, unique), component, created and revoked timestamps.
- Token format `jbx_dev_` + 32 random bytes (base64url); only the hash is stored; the raw token is shown once.
- A device guard for `/api/v1/device/*`: `Authorization: Bearer <token>`, rejects revoked or unknown tokens, never logs the token. User sessions are rejected on device routes, and device tokens on user routes.
- Its own rate limit for device routes.
- Master routes for the page in section 4.3: register the SmartSafe, and create, rotate, and revoke the Device Key of each component. Create, rotate, and revoke ask for the Master's password again. Each writes an `account_audit_logs` entry without the key. A read route for the page's status (Master and Member) may wait for JB-003, which brings `last_seen_at`.
- One active key per component, enforced by a partial unique index on the key table for rows that are not revoked. Replacing a board is revoke, then create.
- Registration status for the page: Active while the ESP32 Controller has an active key, otherwise Inactive. A component with no active key reads as `Belum terhubung`.
- `GET /api/v1/device/whoami` returning `{ id, kind, name }` with `Cache-Control: no-store`, to test the guard.
- Rate limits in two layers: per IP, 30 failed token attempts per 15 minutes, checked before the database lookup; per device, 120 requests per minute.

## Out of scope

- Heartbeat, telemetry, events, evidence (JB-003 to JB-005).
- Any web or mobile screen (the web page is JB-011).

## Acceptance criteria

- A board with a valid token is accepted; an unknown, malformed, or revoked token gets 401 without detail.
- The raw token never appears in the database, logs, or error responses.
- Tests cover the guard, revocation, and the user/device route separation.

## Verify

- API tests with `TEST_DATABASE_URL`, `bun run typecheck` in `apps/api`, `direnv exec . bun run lint`.

## Docs to update

- `api-contracts.md` section 2.1 (implemented routes) and section 8, `database.md` section 2.3, `README.md` API section if a new script is added, `CHECKLIST.md`.

## Log

- 2026-11-25: ticket created.
- 2026-11-25: owner decisions before any code: one active board per kind with a partial unique index, `GET /api/v1/device/whoami` now, and the two-layer rate limit (all in Scope). Then the owner paused the ticket: registration must follow the Settings / Device Connection design, which was still being made.
- 2026-11-29: the page content was decided (`device-communication.md` section 4.3): one logical SmartSafe with two components, Device Keys created, rotated, and revoked by the Master (rotate and revoke with the password again), and a Member who only sees status. The CLI registration proposal is dropped.
- 2026-11-30: the Device Connection Figma design and handoff are available at `docs/design/handoffs/settings-device-connection-design-handoff.md` (node `65:1823`). The design dependency is resolved; this ticket remains blocked only on the owner decisions above and the migration work.
- 2026-11-30: owner decisions: Device ID `JB-SAFE-` + 4-digit sequence; SmartSafe, components, and a separate key history table (the partial unique index moves from `devices(kind)` to the key table); Active while the ESP32 Controller has a valid key; Create also asks for the Master's password; a component without an active key or heartbeat shows `Belum terhubung`. Status set to ready.
- 2026-11-30: status set to in-progress. Owner decisions before the migration: tables `smart_safes`, `device_components`, `device_keys` and enum `device_component_kind`; routes under `/api/v1/settings/device-connection` (`GET /`, `POST /smart-safe`, `POST /components/{kind}/key`, `/key/rotate`, `/key/revoke`); error codes `already_registered`, `not_registered`, `key_exists`, `no_active_key`; audit actions `device.registered`, `device.key_created`, `device.key_rotated`, `device.key_revoked`. Register asks for no password but writes an audit entry. The SmartSafe name is always `SmartSafe` (no name field). `whoami` returns `{ id, kind, name, device_id }` (component UUID, `esp32`/`esp32_cam`, `ESP32 Controller`/`ESP32-CAM`, `JB-SAFE-0001`). A Member never sees the Device Key state: `provisioning` is left out of the Member's status response. The status read route is part of this ticket, not JB-003. Last Sync is the ESP32 Controller heartbeat (`device-communication.md` section 4.3).
- 2026-11-30: owner decision on deregistering: a SmartSafe can later be deregistered and registered again with the next number (for example `JB-SAFE-0002`). Not built here: it needs a design and its own ticket (open item in `CHECKLIST.md`; no ticket file yet).
- 2026-11-30: code changed: `apps/api/prisma/schema.prisma` and migration `20261130000000_add_device_registry` (single-row index on `smart_safes`, `number BETWEEN 1 AND 9999` check, partial unique index for one active key per component, hand-written SQL at the end); `lib/device-token.ts` (format, check, SHA-256); `lib/device-guard.ts` (Bearer only, same `401 unauthenticated` "Authentication failed." for every failure, 30 failed attempts per IP per 15 minutes counted before the lookup and refunded on success, 120 requests per component per minute, `429 rate_limited` with `Retry-After`, optional required kind with `403 forbidden` for the wrong board, meant for JB-005 and JB-006); `services/device-registry.ts`; `routes/device.ts` (`whoami`, `no-store`); `routes/device-connection.ts` (key routes need `current_password`: wrong is `422 validation_failed` with `fields.current_password`, 5 failed attempts per user per 15 minutes then `429`, refunded on success); `lib/audit.ts` (four actions, metadata keys `device_id` and `component`); `index.ts` mounts both route groups. Behaviour worth knowing: with no SmartSafe, `GET` returns `{ smart_safe: null, components: [] }` (plus `provisioning: []` for the Master); a `not_connected` component still returns its stored heartbeat values (the UI shows `—`); a Register that loses a race may consume a sequence number. Tests: `lib/device.test.ts` (13, no database) and `routes/device-connection.test.ts` (27, database).
- 2026-11-30: checks run: root `bun run lint` pass; `apps/api` `bun run typecheck` pass; `apps/api` `bun run test` 68 pass, 159 skip, 0 fail; `apps/api` `bun run build` pass; web `bun run test` 71 pass. The database-backed tests were skipped: PostgreSQL was not running and the new migration is not applied anywhere. **The 27 new database tests in `routes/device-connection.test.ts` have not run yet.** The owner must apply the migration to the dev and test databases (then staging) and run the API tests with `TEST_DATABASE_URL`.
- 2026-11-30: docs updated: `api-contracts.md` (status, 2.1, section 4 device guard and `whoami`, section 8 rewritten, error list), `database.md` (status, 1.1, 2.1.2 audit actions, 2.3 rewritten, ER sketch), `device-communication.md` (status, 2, 4, 4.3, 5, 10), `authorization.md`, `architecture.md`, `data-flow.md`, a dated note in `settings-device-connection-design-handoff.md` (Create also needs the password although the info box names only Rotate/Revoke; Revoke leads to `Belum terhubung`; Figma-derived text unchanged), `docs/design/README.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`. Open point for JB-003 recorded in `CHECKLIST.md` and `device-communication.md` section 10: which board going Offline raises `device.connectivity`, and a `Belum terhubung` board must not send "reconnected".
- 2026-11-30: status stays in-progress, not done: `docs/tickets/README.md` defines `done` as finished and verified, and the database tests have not run. Set it to `done` (here and in the index) once the owner has applied the migration and the API tests pass with `TEST_DATABASE_URL`. Not committed.
- 2026-11-30: the owner applied migration `20261130000000_add_device_registry` to the dev and test databases (`prisma migrate status` on `jagabox_test` showed it pending before, then the suite ran against it). Staging is not migrated yet. Change after review: Last Sync now follows the ESP32 Controller heartbeat only, as `device-communication.md` section 4.3 says (the first version took the latest heartbeat of either board).
- 2026-11-30: `apps/api` `bun run test` with `TEST_DATABASE_URL` pointing at `jagabox_test`: 221 pass, 0 fail, including the 27 database tests in `routes/device-connection.test.ts`. Status set to done.
- 2026-11-30: the owner applied the migration to staging.
