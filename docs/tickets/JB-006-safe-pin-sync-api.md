# JB-006 — Safe PIN sync (API side)

| Status | Who | Depends on |
|---|---|---|
| done | Agent + owner (migration) | JB-002, JB-003 |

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
- 2026-12-01: owner decisions, settled before coding:
  - Changing the PIN asks for the Master's password again. This closes the question that was still open (log line of 29 Nov 2026 above; `device-communication.md` section 4.3, `architecture.md` section 6.1, the handoff). It shares the Device Key routes' password limiter: 5 wrong passwords per Master per 15 minutes, and a correct password refunds its attempt.
  - PIN: exactly 6 digits, each 1–4, typed twice. Verifier: a new random 16-byte salt on every save and SHA-256(salt bytes ‖ the 6 digits as ASCII). Test vector: salt `000102030405060708090a0b0c0d0e0f` and PIN `123412` give `b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d`.
  - At rest: only the salt and hash, sealed with the secret box (purpose `safe-pin-verifier`, key `NOTIFICATION_SECRET_KEY`). Changing that key means the Master saves the PIN again; the ESP32 keeps its last PIN meanwhile.
  - Honest note: 4,096 combinations, so whoever holds a verifier (the ESP32's flash, a database dump together with the key, or the ESP32 Controller's Device Key) can brute-force the PIN quickly. The real controls are no plain-text storage, delivery over TLS to the ESP32 Controller's key only, the RFID card first, and the alarm after 3 failed accesses.
  - Routes: `PUT /api/v1/settings/device-connection/safe-pin` with `{ pin, confirm_pin, current_password }` (`confirm_pin` must also match the pattern), `200 { safe_pin }`, audit `device.safe_pin_set` with `{ config_version }`, `409 not_registered`. `GET /api/v1/device/config` for the ESP32 Controller only (camera `403`), `{ config_version, safe_pin: { algorithm, salt, hash } | null }`, `503 config_unavailable`.
  - The heartbeat answers the safe's `config_version` to the ESP32 Controller and always `0` to the ESP32-CAM. The ESP32 Controller's `applied_config_version` is stored with `config_applied_at`, which changes only when the value changes; the camera's is ignored.
  - Status: `safe_pin { status not_set|pending|applied, set_at, applied_at }` for the Master only; `diagnostics.pin_in_sync` for both roles, `null` while no PIN was saved. Revoke clears the stored applied version and time; Rotate keeps them.
  - Firmware notes for JB-008 go in `api-contracts.md` section 4.2.3: the byte construction and test vector, constant-time compare, always send `applied_config_version` (`0` when none), report the version from the config response, never fall back to the firmware default PIN on `null` or `503`, never print PIN digits over Serial, and flash/NVS encryption recommended.
- 2026-12-01: code changed: `apps/api/prisma/schema.prisma` and migration `20261204000000_add_safe_pin` (enum `safe_pin_algorithm`, table `safe_pins` keyed by `smart_safe_id`, columns `device_components.applied_config_version` and `config_applied_at`, and hand-written checks: `config_version` 1–2147483647, `verifier_key_id` 16 hex characters, `applied_config_version` 0–2147483647). New: `lib/safe-pin.ts` (pattern, verifier, sealing, status and sync fact), `services/safe-pin.ts` (`setSafePin`, `readDeviceConfig`). Changed: `routes/device-connection.ts` (the `PUT /safe-pin` route, sharing the password limiter), `routes/device.ts` (`GET /config` for `esp32`, the applied version passed to the heartbeat), `services/device-telemetry.ts` (the heartbeat stores the applied version and answers the real version; the `CONFIG_VERSION` constant is gone), `services/device-registry.ts` (`safe_pin` and `pin_in_sync` in the status, Revoke clears the applied version, `notRegistered` exported), `lib/audit.ts` (`device.safe_pin_set`, metadata `config_version`), `index.ts` (a second secret box with the same key for the purpose `safe-pin-verifier`). Tests: `lib/safe-pin.test.ts` (new, no database), `routes/device-connection.test.ts` (Safe PIN block, database), `routes/device.test.ts` (config route and heartbeat, no database), `services/device-telemetry.test.ts`, and the `pinSecrets` wiring in the other route and service tests.
- 2026-12-01: behaviour worth knowing, from the code: the role is checked before the PIN confirmation, and a mismatch is refused before the password, so it never counts toward the limit; the SmartSafe is checked after the password, so without one a correct password gets `409 not_registered`; saving the same PIN again still bumps the version and gives a new salt; `GET /api/v1/device/config` changes nothing, so only a heartbeat reporting the current version makes the status `applied`; a heartbeat without `applied_config_version` leaves the stored value, and one that is not stored (key revoked meanwhile) stores nothing; `applied_at` is the time of the first heartbeat that reported the version, so a reflashed board that reports `0` and then the version again gets a new time; while `pending` the API does not say whether the safe still uses the firmware PIN (never applied one) or the previous saved PIN; the status and the heartbeat need no decryption, so only the config route answers `503` after a key change, with one log line and no value; there is no route that removes the PIN; the password limiter lives in the API process and a restart clears it.
- 2026-12-01: migration applied by the agent, under the per-ticket exception in `docs/tickets/README.md`: the owner explicitly allowed the agent to apply this ticket's migration to the **local** dev and test databases. Applied with `bun run db:migrate:deploy`; `prisma migrate status`: 9 migrations, up to date on `jagabox_dev` and `jagabox_test`. Staging is not migrated; the owner applies it there.
- 2026-12-01: checks run: root `bun run lint` pass; `apps/api` `bun run typecheck` pass; `apps/api` `bun run build` pass (413 modules); `apps/api` `bun run test` without `TEST_DATABASE_URL` 244 pass, 250 skip, 0 fail; with `TEST_DATABASE_URL` pointing at `jagabox_test` 485 pass, 0 fail.
- 2026-12-01: docs updated: `api-contracts.md` (status, 2.1, section 4 intro and the board limit, 4.1 answer, applied version and effects, new 4.2.3 Device config with the firmware notes, 8, 8.1 `safe_pin` and `pin_in_sync`, 8.2, 8.3 limiter, new 8.4 Safe PIN, 10), `database.md` (status with nine migrations, 2.1.2, 2.3 columns and deregister note, 2.8 key change, new 2.12 `safe_pins`, ER sketch), `device-communication.md` (status, decisions table, 2, 3, 4, 4.2 decided, 4.3 diagnostics and "Still open", 10 items 2 and 3), `architecture.md` (6.1 decided, 7 table, 9), `authorization.md`, `data-flow.md` (status, 8 step 6), `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`, a dated note in `settings-device-connection-design-handoff.md` (Figma-derived text unchanged), `docs/design/README.md`, tickets JB-008 and JB-011, and `docs/tickets/README.md`.
- 2026-12-01: status set to done (here and in the index): the code is verified and the database tests pass. JB-011 is now `ready`; JB-008 stays `blocked`, only on JB-007. Staging is not migrated yet. Not committed.
- 2026-12-01: the owner applied migration `20261204000000_add_safe_pin` to staging.
