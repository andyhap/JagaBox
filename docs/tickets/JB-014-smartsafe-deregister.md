# JB-014 — Deregister the SmartSafe

| Status | Who | Depends on |
|---|---|---|
| done | Agent + owner (decisions, design, maybe a migration) | JB-002, JB-011 |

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

## Decisions (3 Dec 2026)

- **Design:** no Figma revision. The agent designed the button, dialog, and page after deregistering (Device Connection handoff, note of 3 Dec 2026).
- **Data:** every Device Key is revoked. The SmartSafe row stays with `deregistered_at`, and its boards stay with their last heartbeat values and `connectivity` `not_connected`. Events, telemetry, and photos stay as history: Alerts, Camera, the Monitoring trend, and the dashboard's event list keep showing them. The live values and the diagnostics come only from the registered SmartSafe.
- **Safe PIN:** the old PIN row stays with the old SmartSafe. The next SmartSafe starts without a web PIN, so the safe uses its firmware PIN.
- **Rules:** the Master's password and the Device ID typed again; audit `device.smartsafe_deregistered` with `device_id`; no Telegram message.
- **Schema:** migration `20261206000000_add_smart_safe_deregister` adds `deregistered_at` and replaces the single-row index with a partial one on `deregistered_at IS NULL`. The agent applied it to the local dev and test databases with permission; staging and production are run by hand.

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
- 2026-12-03: decisions settled (above) and built. API `POST /api/v1/settings/device-connection/smart-safe/deregister`, active-SmartSafe lookups in the registry, Safe PIN, device guard, and the dashboard's live reading; web button and dialog on `/settings/device-connection`; on phone width the dashboard's not-registered banner now wraps its text properly. Checks: API tests 506 pass (6 new), API typecheck, web tests 141 pass, root lint, web build, and a headless browser check at 1440 and 390 in both languages. Done.
- 2026-12-03: follow-up. Event and evidence views carry `smart_safe: { device_id, deregistered }`; the web and the mobile app label only rows of a deregistered SmartSafe, for example `JB-SAFE-0001 (old safe)` / `(brankas lama)`. API tests 506 pass, web tests 141 pass.
