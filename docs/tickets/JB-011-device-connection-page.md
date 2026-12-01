# JB-011 — Settings / Device Connection web page

| Status | Who | Depends on |
|---|---|---|
| done | Agent | JB-002, JB-003, JB-006 |

## Goal

Build the Device Connection tab in web Settings as decided on 29 Nov 2026: the SmartSafe status, its two components, Device Keys, health checks, and the safe PIN on one page.

## Read first

- `docs/system-design/device-communication.md` section 4.3 (the page), and sections 4.1, 4.2, 5, and 7
- `docs/system-design/authorization.md` (Member sees status only)
- `docs/design/handoffs/settings-device-connection-design-handoff.md` (Figma frame `65:1823`)
- The existing Settings tabs: `apps/web/src/features/settings/` and `components/SettingsTabs.tsx`

## Before starting

- The Figma design and handoff now exist. Use the handoff as the visual source of truth; do not build from section 4.3 alone.
- The handoff's mockup data has combinations that cannot happen (a `No Key` camera shown Online, a default PIN shown as `Menunggu brankas`); follow the handoff rules, not the picture. Keep the current sidebar with icons, and do not add a `Master Only` badge.
- ~~Still open: whether changing the safe PIN asks for the Master's password~~: decided on 1 Dec 2026, yes (JB-006, `api-contracts.md` section 8.4).

## Scope

- One page with five sections: Registered Devices, Device Components, Device Provisioning, Device Diagnostics, Safe PIN.
- Device Components displays Device Status Online, Offline, or `Belum terhubung`; Device Key state is displayed only in Device Provisioning.
- Safe PIN sync status: `Belum ada PIN baru`, `Menunggu brankas`, or `Sudah diterapkan`.
- Diagnostics shows health checks only (section 4.3), never sensor values; those stay on Dashboard and Monitoring. The desktop diagnostics grid uses the approved 2–2–1 arrangement.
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
- 2026-11-30: Figma frame `Settings / Device Connection / Desktop - 1440` (`65:1823`) and `settings-device-connection-design-handoff.md` are ready. Sidebar is fixed while the right content scrolls. Device Components uses Device Status (Online/Offline); Device Key state stays in Provisioning. Diagnostics uses the 2–2–1 card grid. Ticket remains blocked on JB-002, JB-003, and JB-006, not on the design.
- 2026-11-30: owner corrections: third Device Status `Belum terhubung`, third PIN sync status `Belum ada PIN baru`, no `Master Only` badge, sidebar keeps its icons, Create asks for the password. The handoff was updated.
- 2026-12-01: JB-006 is done, so every dependency (JB-002, JB-003, JB-006) is done and this ticket is ready. The Safe PIN API: `PUT /api/v1/settings/device-connection/safe-pin` with `{ pin, confirm_pin, current_password }` (the password is asked again, sharing the Device Key limit), `safe_pin { status, set_at, applied_at }` in the Master's status, and `diagnostics.pin_in_sync` for both roles (`api-contracts.md` sections 8.1 and 8.4). Open for this ticket: the `Menggunakan PIN bawaan firmware` indicator. It is certain only for `not_set`; while `pending` the API does not say whether the safe still uses the firmware PIN or a previous saved PIN (see the handoff note of 1 Dec 2026).
- 2026-12-01: owner decisions, settled before starting: (1) `Menggunakan PIN bawaan firmware` shows only when `safe_pin.status` is `not_set`; while `pending` the page shows a neutral line and does not claim which PIN is active; no API change. This closes the "open for this ticket" item above. (2) The new dialog texts (create, rotate, and revoke key; the one-time key dialog with the `secrets.h` steps; the Set PIN form; messages) are in English; the status, diagnostic, and Safe PIN status labels stay Indonesian, as in the handoff. (3) The Provisioning info box reads `Create / Rotate / Revoke perlu password Master.` and `Setelah Rotate, key lama langsung nonaktif dan brankas Offline sampai board di-flash ulang. Setelah Revoke, board Belum terhubung.` (4) The sidebar mini status and the header chip stay static; wiring them to real status is out of scope (follow-up).
- 2026-12-01: implemented in `apps/web` (no API or database change). Route `/settings/device-connection` (`DeviceConnectionPage.tsx`, parts in `features/settings/device-connection/`); Settings keeps three tabs, and the third is now a link instead of a disabled item. The Master sees all five sections; a Member sees Registered Devices, Device Components, and Device Diagnostics. Implementer choices: polling every 15 s with `setTimeout`; a first-load error shows Try again, and a later refresh failure keeps the last data with a "Couldn't refresh" note; Last Sync shows `—` while the Controller is `Belum terhubung`; a photo success and failure with the same timestamp counts as a failure; `sensors_reporting` false or `null` shows `Tidak ada data`; Atur PIN and the key buttons are disabled until a SmartSafe is registered; footer `SmartSafe · Settings`. A new key lives only in the dialog's state (no storage, URL, or log); Escape cannot close that dialog, and Copy has a fallback. 36 new tests cover the status mapping (`deviceConnectionStatus.test.ts`).
- 2026-12-01: checks run: `direnv exec . bun run test` 107 pass, 0 fail (10 files); `direnv exec . bun run lint` pass; `direnv exec . bun run build` (`tsc -b` and `vite build`) pass.
- 2026-12-01: not verified: the visual comparison against the Figma frame at 1440 (the agent's preview browser lacked system libraries), so the owner still needs to check it; the project has no DOM or component tests, so the dialogs and polling are covered only by the status-mapping unit tests and the build. Follow-ups: owner visual check at 1440; wire the sidebar mini status and header chip to real status (later ticket); no way to remove the PIN or reset it to the firmware default; no SmartSafe deregister.
- 2026-12-01: status set to done (here and in the index), with the visual check at 1440 still open for the owner. Docs updated: `architecture.md`, `api-contracts.md`, `authorization.md`, `device-communication.md`, `data-flow.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `docs/design/README.md`, and the Device Connection handoff.
- 2026-12-01: the owner tested the page and checked it against the Figma frame at 1440: it looks right. The visual check is done.
