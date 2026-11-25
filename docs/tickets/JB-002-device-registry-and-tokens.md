# JB-002 — Device registry and device tokens

| Status | Who | Depends on |
|---|---|---|
| ready | Agent + owner (migration) | — |

## Goal

Let the API know the safe's two boards (ESP32 and ESP32-CAM) and authenticate them with per-board tokens, as the base for every device route.

## Read first

- `docs/system-design/device-communication.md` sections 1, 2, 4, and 4.1
- `docs/system-design/database.md` section 2.3 (`Device`) and the session-token pattern in section 2.1.1
- `docs/system-design/authorization.md` (device routes versus user routes)
- `docs/system-design/authentication.md` (how session tokens are hashed)
- Existing code: `apps/api/src/lib/session-token.ts`, `apps/api/src/lib/session-guard.ts`, `apps/api/scripts/create-master.ts`

## Before starting

- Settings / Device Connection has no final design, so there is no screen yet. Ask the owner how a Master registers a board until then. Proposed: a protected CLI command like `master:create`, for example `bun run device:create --kind esp32 --name "Main board"`, which prints the token once, plus `device:revoke`.
- Confirm the device kinds: `esp32` (main controller) and `esp32_cam`.

## Scope

- Prisma schema for devices: id, kind, display name, token hash (SHA-256, unique), created/revoked timestamps, `last_seen_at`. The owner creates and applies the migration.
- Token format `jbx_dev_` + 32 random bytes (base64url); only the hash is stored; the raw token is shown once.
- A device guard for `/api/v1/device/*`: `Authorization: Bearer <token>`, rejects revoked or unknown tokens, never logs the token. User sessions are rejected on device routes, and device tokens on user routes.
- Its own rate limit for device routes.
- The registration path agreed under "Before starting", writing an `account_audit_logs` entry if it is a Master action.
- A trivial authenticated route to test the guard (for example `GET /api/v1/device/whoami` returning the device kind and name), unless the owner prefers to wait for JB-003.

## Out of scope

- Heartbeat, telemetry, events, evidence (JB-003 to JB-005).
- Any web or mobile screen.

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
