# JB-013 — Remove the safe PIN or reset it to the firmware default

| Status | Who | Depends on |
|---|---|---|
| done | Agent (API and web) + hardware team (firmware, JB-008) | JB-006, JB-011; firmware side with JB-008 |

## Goal

Let the Master take back a PIN that was set from the web, so the safe goes back to its firmware default PIN, in a way the ESP32 Controller can act on safely.

## Read first

- `docs/system-design/api-contracts.md` sections 4.1 (heartbeat `config_version`), 4.2.3 (device config and the firmware notes), and 8.4 (`PUT …/safe-pin`)
- `docs/system-design/device-communication.md` section 4.3 (Safe PIN and its sync statuses)
- `docs/system-design/database.md` (`safe_pins`, `device_components.applied_config_version`)
- `docs/tickets/JB-006-safe-pin-sync-api.md` and `JB-011-device-connection-page.md` (Log)

## Decisions (3 Dec 2026)

- **Device contract:** `GET /api/v1/device/config` has `"pin_mode": "custom" | "firmware_default"`. A reset bumps `config_version`, sets `firmware_default`, and sends `safe_pin: null`. Firmware goes back to its own PIN only on an explicit `firmware_default`; a missing `pin_mode`, `null` alone, a `503`, or an error keeps the stored PIN. Never saved: `{ config_version: 0, pin_mode: "firmware_default", safe_pin: null }`.
- **Behaviour:** the Master's password is asked again (shared limit of 5 wrong passwords per 15 minutes); audit `device.safe_pin_reset` with only the version; status `pending` until the board reports the new version, then `applied`; "Using the firmware default PIN" shows only after `applied`; possible only while a PIN set from the web is in use (`409 safe_pin_not_set` otherwise).
- **Design:** no Figma. The agent designs it with the existing patterns: a secondary button "Reset to firmware PIN" under "Set PIN" (Master only, shown only for a custom PIN) and a confirmation dialog with the password, like the Device Key dialog. Mobile is out of scope.
- **Migration:** `20261205000000_add_safe_pin_reset` (enum `safe_pin_mode`, column `mode`, nullable verifier columns, and a check that ties them to the mode). The agent may apply it to the local dev and test databases only.

## Before starting (original questions, answered above)


- **The device contract.** Today `safe_pin: null` means "the Master never saved a PIN". Section 4.2.3 tells the firmware never to fall back to the firmware PIN on `null`, a `503`, or an error. A reset therefore needs its own explicit signal that firmware cannot confuse with a failure, for example a new config version with a "use firmware default" marker. The owner and the hardware team must agree the shape, and JB-008 must implement it.
- **Behaviour.** Does a reset:
  - ask for the Master's password (as Set PIN does);
  - write an audit entry;
  - go through `pending` → `applied` like a new PIN?

  Which status texts appear afterwards (for example, does `Menggunakan PIN bawaan firmware` come back only after the board confirms)?
- **Design.** A Figma design or an owner-approved addition to the Safe PIN section: the button, the confirmation dialog, and the texts.
- **Migration.** Whether the stored data needs a change (for example a reset marker in `safe_pins`), which would mean a migration by the owner.

## Scope (after the decisions)

- API: a Master-only route to reset the PIN, its validation, rate limit, and audit, following the decisions above.
- Device config: the agreed reset signal in `GET /api/v1/device/config`, with the config version bump.
- Web: the control in the Safe PIN section of `/settings/device-connection`, per the design.
- Tests for the route, the config answer, and the status mapping.

## Out of scope

- The firmware change itself (JB-008 or a follow-up hardware ticket), and the mobile app.

## Acceptance criteria

- After a reset, the server never sends the old verifier again, and firmware can tell a reset from an error.
- The Safe PIN status texts stay correct before and after the board applies the reset.
- A Member cannot reach the control, and the API denies it anyway.

## Verify

- API tests with `TEST_DATABASE_URL` pointing at `jagabox_test`, `bun run typecheck` in `apps/api`, web `bun run test`, root `bun run lint`, and `bun run build`.

## Docs to update

- `api-contracts.md` 4.2.3 and 8.4, `device-communication.md` 4.3, `database.md` if the schema changes, the Device Connection handoff, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`.

## Log

- 2026-12-01: ticket created from the JB-011 follow-ups. Blocked on the device contract, behaviour, and design decisions above.
- 2026-12-03: decisions settled (section Decisions); done. API: `POST /api/v1/settings/device-connection/safe-pin/reset` (`routes/device-connection.ts`), `resetSafePin` and `pin_mode` in `services/safe-pin.ts`, `mode` in `lib/safe-pin.ts`, audit `device.safe_pin_reset`. Migration applied by the agent to local `jagabox_dev` and `jagabox_test` (`prisma migrate deploy`; `migrate diff` against the schema is empty). Web: `SafePinResetModal.tsx`, the reset button in `SafePinSection.tsx`, status texts for a reset in `deviceConnectionStatus.ts`, and EN/ID texts. Checks: API typecheck pass; API tests with `jagabox_test` 500 pass, 0 fail (2 new route tests, existing tests updated for `mode` and `pin_mode`); web typecheck and build pass; web tests 141 pass (1 new); root lint pass. Not checked in a browser. Still to do: staging and production migration (project owner, `db:migrate:deploy`), and the firmware side in JB-008.
