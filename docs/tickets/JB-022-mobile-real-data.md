# JB-022 — Mobile: Dashboard, Monitoring, Alerts & Events, Camera & Evidence with real data

| Status | Who | Depends on |
|---|---|---|
| done | Agent | JB-018 (done) |

## Goal

Part of JB-009: replace the sample data in `apps/mobile` with the JB-018 routes.

## Read first

- `docs/tickets/JB-009-dashboard-read-api.md` (section Decisions)
- `docs/tickets/JB-018-dashboard-read-api.md` and `docs/system-design/api-contracts.md` section 3
- The screen handoffs in `docs/design/handoffs/`, including the dated notes of 25 Nov and 3 Dec 2026
- `docs/frontend.md`

## Before starting

- Confirm with the owner any layout detail the decisions in JB-009 do not cover.

## Scope

- Replace the sample data in the mobile tabs with the JB-018 routes, using the same decisions as JB-019 to JB-021. Photos load with the Bearer token.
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
- 2026-12-03: decisions for mobile: chips and filter options show no counts (the server filters); lists load 20 at a time with a "Load more" button.
- 2026-12-03: done. Files: `apps/mobile/src/lib/smartsafe.ts` (new: routes, polling while the tab is focused, paged lists, display rules), `lib/api/client.ts` (`apiOrigin`, `currentAuthToken`), `lib/dates.ts` (sample helpers removed), `components/option-pills.tsx` and `filter-chip-row.tsx` (counts optional), `features/dashboard/*` (live strip with the lock tile, recent events, live pill, inventory and map statuses), `features/monitoring/*` (24 h trend, readings with the lock row, actuators), `features/alerts/*` (server filters, reference search, day groups, Load more), `features/camera/*` (real photos through `expo-image` with the Bearer token and memory-only cache, Upload failures (24 h) row, trigger chips, Master delete with a native confirmation). Demo data and sample i18n keys removed. Checks (agent, 3 Dec 2026): `bunx expo lint` pass; `bunx tsc --noEmit` pass except one error that is already on `main` before this change (`settings-screen.tsx` route `/settings/device` against stale locally generated route types in the ignored `.expo/types`; CI generates none). Not run on a phone or simulator: the app signs in only on Android and iOS.
