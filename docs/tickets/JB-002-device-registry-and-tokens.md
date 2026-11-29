# JB-002 — Device registry and device tokens

| Status | Who | Depends on |
|---|---|---|
| blocked | Agent + owner (migration) | Owner decisions listed under Before starting |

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
- Before coding, settle the remaining proposals that affect this API: the Device ID format, how the logical SmartSafe and its two components are stored, the exact Active/Inactive registration rule (the current proposal ties it to the ESP32 Controller key), and whether creating the first key asks for the Master's password. These are still open; the ticket remains blocked until they are confirmed.

## Scope

- Prisma schema for devices: id, kind, display name, token hash (SHA-256, unique), created/revoked timestamps, `last_seen_at`. The owner creates and applies the migration.
- Token format `jbx_dev_` + 32 random bytes (base64url); only the hash is stored; the raw token is shown once.
- A device guard for `/api/v1/device/*`: `Authorization: Bearer <token>`, rejects revoked or unknown tokens, never logs the token. User sessions are rejected on device routes, and device tokens on user routes.
- Its own rate limit for device routes.
- Master routes for the page in section 4.3: register the SmartSafe, and create, rotate, and revoke the Device Key of each component. Rotate and revoke ask for the Master's password again. Each writes an `account_audit_logs` entry without the key. A read route for the page's status (Master and Member) may wait for JB-003, which brings `last_seen_at`.
- One active key per component kind (`esp32`, `esp32_cam`), enforced in the database by a partial unique index on active (not revoked) rows. Replacing a board is revoke, then create.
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
