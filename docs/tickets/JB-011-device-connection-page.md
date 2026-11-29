# JB-011 — Settings / Device Connection web page

| Status | Who | Depends on |
|---|---|---|
| blocked | Agent | The Figma design and its handoff; JB-002, JB-003, JB-006 |

## Goal

Build the Device Connection tab in web Settings as decided on 29 Nov 2026: the SmartSafe status, its two components, Device Keys, health checks, and the safe PIN on one page.

## Read first

- `docs/system-design/device-communication.md` section 4.3 (the page), and sections 4.1, 4.2, 5, and 7
- `docs/system-design/authorization.md` (Member sees status only)
- The Device Connection design handoff, once it exists in `docs/design/handoffs/`
- The existing Settings tabs: `apps/web/src/features/settings/` and `components/SettingsTabs.tsx`

## Before starting

- The Figma design and its handoff must exist. Do not build from section 4.3 alone.
- Confirm the proposals at the end of section 4.3 that the design leaves open.

## Scope

- One page with five sections: Registered Devices, Device Components, Device Provisioning, Device Diagnostics, Safe PIN.
- Diagnostics shows health checks only (section 4.3), never sensor values; those stay on Dashboard and Monitoring.
- The key dialog that shows a new key once, with Copy and the `secrets.h` steps; Rotate and Revoke with a password prompt and a clear warning.
- Polling every 15 s, the Offline and Stale states, and the empty, loading, and error states from the design.
- A Member sees the three status sections only.

## Out of scope

- The API routes (JB-002, JB-003, JB-006).
- Mobile screens.
- Wi-Fi or API endpoint settings, and Test Sensor or Test connection buttons (not part of the decision).

## Acceptance criteria

- The page matches the design at 1440 and keeps the Settings tabs at three.
- A key is visible only in the dialog right after it is created or rotated.
- A Member cannot see or reach the key and PIN controls; the API denies them anyway.

## Verify

- `direnv exec . bun run test` (web), `direnv exec . bun run lint`, `direnv exec . bun run build`.

## Docs to update

- `architecture.md` (frontend status and the Figma frame table), `CHECKLIST.md`, the design handoff if it lists implementation status.

## Log

- 2026-11-29: ticket created after the owner decided the page content.
- 2026-11-29: Diagnostics changed from the latest sensor values to health checks (owner's correction).
