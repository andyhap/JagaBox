# JB-012 — Real device status in the sidebar card and header chip

| Status | Who | Depends on |
|---|---|---|
| done | Agent | JB-003, JB-011 |

## Goal

Replace the static device texts in the web app shell with the SmartSafe's real status, so every page shows whether the safe is registered and online.

## Read first

- `docs/system-design/device-communication.md` section 4.3 (Registered Devices, Device Status, `Belum terhubung`, Last Sync from the ESP32 Controller heartbeat)
- `docs/system-design/api-contracts.md` section 8 (`GET /api/v1/settings/device-connection`, both roles)
- `docs/system-design/authorization.md` (a Member sees status only)
- The Device Connection handoff (`docs/design/handoffs/settings-device-connection-design-handoff.md`), and the header and sidebar notes in the other handoffs (`dashboard-design-handoff.md`, `monitoring-design-handoff.md`)
- Existing code: `apps/web/src/components/layout/Sidebar.tsx` (the `Demo workspace` card), `apps/web/src/components/layout/PageHeader.tsx` (the `SmartSafe 01` / `Demo device` chip), and the status mapping in `apps/web/src/features/settings/device-connection/`

## Before starting

Settle with the owner:

- The text of the sidebar card and the header chip in each state:
  - no SmartSafe registered;
  - registered and Online;
  - Offline;
  - `Belum terhubung`.

  Does the chip show the Device ID (`JB-SAFE-0001`), Last Sync, or both? The Figma frames only show the static demo text.
- Whether the header chip keeps the user's avatar initial.
- How often to refresh. The Device Connection page polls every 15 s. One shared poll for the shell and that page avoids a second request loop.
- How a request error looks in the shell (keep the last value, or show a neutral state).

## Scope

- Read the status from the existing `GET /api/v1/settings/device-connection`. No API or database change.
- One shared data source for the shell, reusing the Device Connection status mapping instead of a second copy.
- Update the sidebar card and the header chip in the states agreed above, in light and dark themes.
- A Member sees the same status, never Device Key or PIN details.

## Out of scope

- Any API change, the dashboard read API (JB-009), and the mobile app.
- New screens or layout changes beyond the texts and the status dot.

## Acceptance criteria

- With no SmartSafe, the shell says so instead of `Demo device` or `No live device connected`.
- When the ESP32 Controller goes Offline or `Belum terhubung`, the shell changes within one polling interval, without a page reload.
- The shell and the Device Connection page do not each run their own polling loop.
- Tests cover the state-to-text mapping.

## Verify

- `direnv exec . bun run test` (web), `direnv exec . bun run lint`, `direnv exec . bun run build`.

## Docs to update

- `architecture.md` (frontend status), `CHECKLIST.md` (the open item about the static sidebar status and chip), the affected handoffs if they describe the chip text.

## Log

- 2026-12-01: ticket created from the JB-011 follow-ups (the sidebar mini status and header chip stayed static by the owner's decision).
- 2026-12-01: owner decisions (nothing left to settle). The status shown is the ESP32 Controller's Device Status. Texts (Indonesian shown; English follows JB-016):
  - No SmartSafe: sidebar `SmartSafe belum terdaftar` / `Daftarkan di Settings > Device connection`; chip `SmartSafe` / `Belum terdaftar`, grey dot.
  - Online: sidebar `SmartSafe Online` / `Last Sync: <time>`; chip `<Device ID>` / `Online`, green dot.
  - Offline: sidebar `SmartSafe Offline` / `Last Sync: <time>`; chip `<Device ID>` / `Offline`, red dot.
  - `Belum terhubung`: sidebar `SmartSafe Belum terhubung` / `Last Sync: —`; chip `<Device ID>` / `Belum terhubung`, grey dot.
  - The chip keeps the user's avatar initial.
  - One shared 15 s poll for the shell and the Device Connection page. A failed request keeps the last value; before any data arrives the shell shows a neutral `Memuat status…`.
- 2026-12-01: implemented. One shared store, `apps/web/src/features/settings/device-connection/deviceConnectionStore.ts` (`useSyncExternalStore`): the first subscriber starts a 15 s poll of `GET /api/v1/settings/device-connection`, the last one to unmount stops it and clears the data (sign-out). It requests only while signed in (none on Login or Forgot password), an older answer never overwrites a newer one, and a failed poll keeps the last value. The state-to-text mapping is `shellStatus.ts`, which reuses the Device Connection status mapping; the texts are the `shellDevice.*` keys in `lib/i18n/en.ts` and `id.ts`. The sidebar card (`Sidebar.tsx`) and the header chip (`PageHeader.tsx`, avatar initial kept) show the ESP32 Controller's Device Status for both roles, never Device Key or PIN details.
- 2026-12-01: the Device Connection page (`DeviceConnectionPage.tsx`) no longer runs its own loop. It reads the same store; the first-load error with Try again and the refresh-failed note are unchanged. The Register and PIN-save responses are applied to the store at once and then reloaded, and key actions trigger an immediate reload, so the shell updates too. Opening the page shows the shared data, which can be up to 15 s old.
- 2026-12-01: deviations from the decisions above: (1) the sidebar card's old `Design preview only` line is removed; (2) while loading, the shell shows `SmartSafe` / `Memuat status…` (`Loading status…` in English); (3) the Offline dot uses `--color-danger`; (4) the Indonesian register hint reads `Daftarkan di Pengaturan > Koneksi perangkat`, matching the Indonesian menu labels, instead of the literal `Settings > Device connection`; the English text is `Register it in Settings > Device connection`. Both languages go through the i18n dictionary (JB-016).
- 2026-12-01: checks: `direnv exec . bun run test` 162 pass, 0 fail (14 files; 15 new tests for the shell texts in both languages and the store behaviour); `direnv exec . bun run lint` pass; `direnv exec . bun run build` pass. No API, database, or dependency change.
- 2026-12-01: not verified (the agent has no browser), open for the owner as for JB-011 and JB-016: light and dark themes, both languages, Master and Member, the Offline transition within about 15 s, one request every 15 s in the Network tab, and no request on Login (`CHECKLIST.md`).
- 2026-12-01: ticket `done`; the owner's browser check is the only open item.
