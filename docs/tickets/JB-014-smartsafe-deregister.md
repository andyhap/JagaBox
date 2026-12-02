# JB-014 — Deregister the SmartSafe

| Status | Who | Depends on |
|---|---|---|
| blocked | Agent + owner (decisions, design, maybe a migration) | JB-002, JB-011 |

## Goal

Let the Master deregister the SmartSafe and later register it again with the next number (for example `JB-SAFE-0002`), as the owner decided on 30 Nov 2026.

## Read first

- `docs/system-design/device-communication.md` sections 4 (the deregister note) and 4.3
- `docs/system-design/api-contracts.md` section 8 (register, keys, the note that a Register lost in a race can consume a number, and the "Not built: a deregister route" line)
- `docs/system-design/database.md` section 2.3 (`smart_safes`, `device_components`, `device_keys`), plus the tables that point at components: heartbeat and telemetry, `device_events`, evidence photos, and `safe_pins`
- `docs/tickets/JB-002-device-registry-and-tokens.md` (Log of 30 Nov 2026)

## Before starting

This ticket stays `blocked` until these are settled:

- **Design.** A Figma design, or an owner-approved addition to the Registered Devices section: the button, the confirmation dialog, the warning text, and the page after deregistering.
- **What happens to the data:**
  - Are all Device Keys revoked?
  - What happens to the components and their heartbeat values?
  - What happens to the safe PIN?
  - Do events, telemetry, and evidence photos stay as history under the old Device ID, or are they removed?
  - What do the Dashboard and the apps show for old data afterwards?
- **Rules.**
  - Does it ask for the Master's password?
  - What audit entry does it write?
  - Is a Telegram notification sent?
- **Schema.** Whether `smart_safes` keeps the old row (for example with a deregistered timestamp) or is replaced. The single-row index decided in JB-002 may need to change, which means a migration by the owner.

## Scope (after the decisions)

- API: a Master-only deregister route with its audit entry, and Register working again with the next sequence number.
- Web: the control and dialog on `/settings/device-connection`, per the design.
- Tests for the route, the data rules above, and registering again.

## Out of scope

- The mobile app, and the firmware (a deregistered board simply gets `401` until it is flashed with a new key).

## Acceptance criteria

- After deregistering, no old Device Key is accepted, and the page shows the unregistered state.
- Registering again gives the next number, never a reused one.
- Old data follows the agreed rule, and a Member cannot reach the control.

## Verify

- API tests with `TEST_DATABASE_URL` pointing at `jagabox_test`, `bun run typecheck` in `apps/api`, web `bun run test`, root `bun run lint`, and `bun run build`.

## Docs to update

- `api-contracts.md` section 8, `database.md` section 2.3, `device-communication.md` sections 4 and 4.3, `authorization.md`, the Device Connection handoff, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`.

## Log

- 2026-12-01: ticket created from the owner's decision of 30 Nov 2026 (JB-002 Log). Blocked on design and the data decisions above.
