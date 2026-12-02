# JB-019 — Web: Dashboard and Monitoring with real data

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

- Dashboard: door, temperature, humidity, and lock cards (lock replaces Movement); recent events; the evidence panel. Monitoring: latest readings, the 24-hour trend, device health; the lock row replaces Motion / shock. Stale and Offline states designed by the agent with the existing tokens. Polling every 15 s on the open page.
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
- 2026-12-03: done. Files: `apps/web/src/components/ui/LiveStatus.tsx` and `LiveData.css` (new: live banner and metric cards, lock card instead of Movement, Stale and Offline dimmed with a text label), `lib/deviceData.ts`, `lib/usePolling.ts` (15 s poll, keeps the last answer on error), `features/dashboard/*` (recent events, component inventory from telemetry, latest photo), `features/monitoring/*` (24 h trend in 5-minute averages refreshed every 60 s, device health, readings with the lock row instead of MPU6050, actuators: only the lock is reported). Demo data, the preview banner, and the demo metric cards are removed. Checks (agent, 3 Dec 2026): root `bun run lint` pass; web `tsc -b` pass; web `bun run test` 140 pass, 0 fail; web `bun run build` pass. Headless Chromium smoke test against the API on the local test database with seeded data (heartbeats, 24 h of telemetry, 10 events, 3 real JPEG photos, one upload failure): Dashboard, Monitoring, Alerts & Events, and Camera & Evidence render real data at 1440 and 390 px in English and Indonesian without horizontal scroll, in the Online and Offline states. Not yet checked by the owner in a browser, and the delete dialog was not clicked through in the browser (the API delete is covered by JB-018 tests).
