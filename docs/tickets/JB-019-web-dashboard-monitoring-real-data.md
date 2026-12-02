# JB-019 — Web: Dashboard and Monitoring with real data

| Status | Who | Depends on |
|---|---|---|
| ready | Agent | JB-018 (done) |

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
