# JB-020 — Web: Alerts & Events with real data

| Status | Who | Depends on |
|---|---|---|
| done | Agent | JB-018 (done) |

## Goal

Part of JB-009: replace the sample data in `apps/web` with the JB-018 routes.

## Read first

- `docs/tickets/JB-009-dashboard-read-api.md` (section Decisions)
- `docs/tickets/JB-018-dashboard-read-api.md` and `docs/system-design/api-contracts.md` section 3
- The screen handoffs in `docs/design/handoffs/`, including the dated notes of 25 Nov and 3 Dec 2026
- `docs/frontend.md`

## Before starting

- Confirm with the owner any layout detail the decisions in JB-009 do not cover.

## Scope

- The event list with range presets, severity, event type, source, and reference search; cursor pages; empty and error states; severity labels Info, Warning, Critical; event titles from the i18n dictionary.
- English and Indonesian text through the existing dictionaries.

## Out of scope

- API changes beyond small fixes found while building the screen (note them in JB-018).

## Acceptance criteria

- No sample data left on the screen; loading, empty, error, Offline, and Stale states shown.
- Member sees everything read-only; Master-only controls hidden for a Member.

## Verify

- `bun run lint`, the app's tests and build; the owner checks it in a browser or on a phone.

## Docs to update

- The screen handoffs, `CHECKLIST.md`, `docs/DOCUMENTATION-UPDATE.md`, this ticket and JB-009.

## Log

- 2026-12-03: ticket created from JB-009; waits for JB-018.
- 2026-12-03: ready; JB-018 is done.
- 2026-12-03: done. Files: `features/alerts/*`, `lib/useCursorPages.ts`. Server filters (range presets, event type = catalog code, severity Info/Warning/Critical, source ESP32 Controller/ESP32-CAM/Server), reference search (`EVT-xxxxxxxx`, 4 to 8 hex characters, hint otherwise), cursor pages with the existing pagination, page 1 refreshes every 15 s, links to the photo, and `?ref=`, `?code=`, `?range=` links from other pages. Checks (agent, 3 Dec 2026): root `bun run lint` pass; web `tsc -b` pass; web `bun run test` 140 pass, 0 fail; web `bun run build` pass. Headless Chromium smoke test against the API on the local test database with seeded data (heartbeats, 24 h of telemetry, 10 events, 3 real JPEG photos, one upload failure): Dashboard, Monitoring, Alerts & Events, and Camera & Evidence render real data at 1440 and 390 px in English and Indonesian without horizontal scroll, in the Online and Offline states. Not yet checked by the owner in a browser, and the delete dialog was not clicked through in the browser (the API delete is covered by JB-018 tests).
