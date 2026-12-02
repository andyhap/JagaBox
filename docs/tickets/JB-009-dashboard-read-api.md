# JB-009 — Dashboard read API and real data in the apps

| Status | Who | Depends on |
|---|---|---|
| done | Agent | JB-003, JB-004, JB-005 (all done); design decisions settled on 3 Dec 2026 |

## Goal

Replace the sample data in Dashboard, Monitoring, Alerts & Events, and Camera & Evidence with real data from the API. Split this into smaller tickets (one per screen) when it becomes ready.

## Read first

- `docs/system-design/api-contracts.md` section 3 (dashboard read endpoints, proposal)
- `docs/system-design/device-communication.md` section 7 (polling every 15 s, Stale after 3 min)
- `docs/system-design/authorization.md` (Member read-only; only the Master deletes photos)
- The handoffs for each screen and their notes dated 25 Nov 2026

## Decisions (3 Dec 2026, owner, who is also the designer)

The Figma files are **not** revised. The code follows these decisions where they differ from the handoffs:

- **Dashboard and Monitoring:** the `Movement: Stable` card (Dashboard) and the `Motion / shock` row (Monitoring) are replaced by the **software lock state** (`locked` / `unlocked`). Shocks appear only as `alarm.shock` events.
- **Stale and Offline:** the agent designs these states with the existing tokens and patterns (a status badge, dimmed values, and "last reading: <time>"). The owner checks them in a browser.
- **Alerts & Events:** follows the event catalog (`device-communication.md` section 3.1). Severities are only `Info`, `Warning`, `Critical` (no `Success`). The sample events `Solenoid unlock command sent` and `Camera evidence uploaded` are dropped.
- **Alerts** are a filter of the event list, not a separate endpoint or resource.
- **Camera & Evidence:** photos only on alarm. The Trigger filter has `PINTU`, `GUNCANG`, `AKSES`. No upload status per photo. The `Pending uploads` card becomes **Upload failures (24 h)**: the count of `camera.upload_failed` events in the last 24 hours, linking to Alerts & Events with that filter. `Related event` and `Captured at` have empty states (show the server receive time when the capture time is missing). The storage key is **not shown**.
- **Photo files:** served through an **authorized proxy route** (for example `GET /api/v1/smartsafe/evidence/:id/file`) for a valid session, Master or Member. No signed URLs.
- **Delete:** Master only, behind a confirmation dialog, permanent, and recorded in the audit log.

## Scope

- Read routes for overview, latest telemetry, events (paged), and evidence (paged, with authorized file access and Master-only delete).
- Web and mobile screens using those routes, polling every 15 s on live pages, with Offline, Stale, Unknown, and No data states.

## Out of scope

- Device ingestion (JB-003 to JB-005).

## Log

- 2026-11-25: ticket created.
- 2026-11-30: JB-003 and JB-004 are done (telemetry in `telemetry_readings`, events in `device_events`). The ticket stays blocked on JB-005 and the design revisions.
- 2026-12-01: JB-005 is done: photos are stored in `evidence_photos` with their files under `EVIDENCE_DIR`, linked to `device_events` by `event_id` (`database.md` section 2.7, `api-contracts.md` sections 4.2.2 and 9). Every dependency ticket is done; the ticket stays blocked on the design revisions only. Still to decide here: how the API serves photo files to the apps. Note for the Camera & Evidence screen: there is no per-photo upload status; a missing photo is a `camera.upload_failed` event (dated note in `camera-evidence-design-handoff.md`).
- 2026-12-03: unblocked. The owner, who is also the designer, settled the design questions without a Figma revision and chose the authorized proxy route for photo files (section Decisions). Next step: split into one ticket per screen, starting with the read routes.
- 2026-12-03: split into JB-018 (API), JB-019 (web Dashboard and Monitoring), JB-020 (web Alerts & Events), JB-021 (web Camera & Evidence), and JB-022 (mobile). API details settled with the owner: 24-hour trend in 5-minute buckets, reference-ID search only (first 8 hex characters of the UUID), range presets 24 h / 7 d / 30 d / 90 d. JB-009 is done when all five are done.
- 2026-12-03: JB-018 (API) done. JB-019 to JB-022 are ready.
- 2026-12-03: JB-019, JB-020, and JB-021 (web) done. Only JB-022 (mobile) is left.
- 2026-12-03: JB-022 (mobile) done. JB-009 is done: JB-018 to JB-022 are all done. Still to do outside the agent: the browser and phone checks in `CHECKLIST.md`.
