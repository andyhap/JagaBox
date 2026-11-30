# JB-006 — Safe PIN sync (API side)

| Status | Who | Depends on |
|---|---|---|
| ready | Agent + owner (migration) | JB-002, JB-003 |

## Goal

Let the Master set the 6-digit safe PIN through the API and deliver it to the ESP32, which checks every entry locally. The server never answers "open".

## Read first

- `docs/system-design/architecture.md` section 6.1 ("Safe PIN set by the Master")
- `docs/system-design/device-communication.md` section 4.2
- `docs/system-design/authorization.md` (Master only)
- `apps/api/src/lib/secret-box.ts` (how the Bot Token is protected at rest) and `apps/api/src/lib/audit.ts`

## Before starting

- Decide the PIN data the ESP32 receives (proposed: a per-device salt plus SHA-256 of salt and PIN, checked with mbedtls on the ESP32) and how the server keeps the PIN at rest.
- Decide whether changing the PIN asks for the Master's password again (proposed: yes, like other sensitive changes).
- The web screen is the Safe PIN section of Settings / Device Connection (decided 29 Nov 2026, `device-communication.md` section 4.3; handoff: `docs/design/handoffs/settings-device-connection-design-handoff.md`). JB-011 implements the web screen. This ticket builds the API only.

## Scope

- Master-only route to set the PIN: exactly 6 digits, each 1–4. Bumps the config version and writes an `account_audit_logs` entry with no PIN value in it.
- Device route for the ESP32 to read its own config (for example `GET /api/v1/device/config`), returning the PIN data and the version.
- The heartbeat answer from JB-003 carries the current version; the ESP32 reports the version it applied, so a read route can tell "waiting for the safe" from "applied".
- The PIN never appears in logs, responses to users, or audit metadata.

## Out of scope

- The web screen (JB-011; the design handoff now exists).
- Firmware changes (JB-008).

## Acceptance criteria

- Only the Master can set the PIN; invalid PINs are rejected with a clear validation error.
- The ESP32 token can read only its own config; the ESP32-CAM token cannot read the PIN data.
- Tests cover validation, permissions, versioning, and the audit entry.

## Verify

- API tests with `TEST_DATABASE_URL`, `bun run typecheck` in `apps/api`, lint.

## Docs to update

- `api-contracts.md`, `database.md`, `architecture.md` section 6.1 ("Still to design" becomes decided), `device-communication.md` section 4.2, `CHECKLIST.md`.

## Log

- 2026-11-25: ticket created.
- 2026-11-29: the PIN screen's place was decided: the Safe PIN section of Settings / Device Connection, Master only, PIN typed twice and never shown again, status "Waiting for the safe" or "Applied" (`device-communication.md` section 4.3). Asking for the Master's password is still a proposal.
- 2026-11-30: the Device Connection handoff is available at `docs/design/handoffs/settings-device-connection-design-handoff.md`; JB-011 can implement the Safe PIN UI from that handoff when its API dependencies are ready.
- 2026-11-30: the read side must tell three sync states apart: no PIN saved yet (`Belum ada PIN baru`), saved but not applied (`Menunggu brankas`), and applied with its time (`Sudah diterapkan`).
- 2026-11-30: JB-003 is done, so every dependency is done and this ticket is ready.
