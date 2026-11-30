# JB-009 — Dashboard read API and real data in the apps

| Status | Who | Depends on |
|---|---|---|
| blocked | Agent | JB-003, JB-004, JB-005, and the design revisions noted in the handoffs |

## Goal

Replace the sample data in Dashboard, Monitoring, Alerts & Events, and Camera & Evidence with real data from the API. Split this into smaller tickets (one per screen) when it becomes ready.

## Read first

- `docs/system-design/api-contracts.md` section 3 (dashboard read endpoints, proposal)
- `docs/system-design/device-communication.md` section 7 (polling every 15 s, Stale after 3 min)
- `docs/system-design/authorization.md` (Member read-only; only the Master deletes photos)
- The handoffs for each screen and their notes dated 25 Nov 2026

## Before starting

- The designer must revise the screens first: photos only on alarm, no Movement reading, the Stale state, the lock state, severities Info / Warning / Critical, and a delete control for the Master.
- Decide how the API serves photo files to the apps (signed URL or an authorized proxy route).

## Scope

- Read routes for overview, latest telemetry, events (paged), and evidence (paged, with authorized file access and Master-only delete).
- Web and mobile screens using those routes, polling every 15 s on live pages, with Offline, Stale, Unknown, and No data states.

## Out of scope

- Device ingestion (JB-003 to JB-005).

## Log

- 2026-11-25: ticket created.
- 2026-11-30: JB-003 and JB-004 are done (telemetry in `telemetry_readings`, events in `device_events`). The ticket stays blocked on JB-005 and the design revisions.
- 2026-12-01: JB-005 is done: photos are stored in `evidence_photos` with their files under `EVIDENCE_DIR`, linked to `device_events` by `event_id` (`database.md` section 2.7, `api-contracts.md` sections 4.2.2 and 9). Every dependency ticket is done; the ticket stays blocked on the design revisions only. Still to decide here: how the API serves photo files to the apps. Note for the Camera & Evidence screen: there is no per-photo upload status; a missing photo is a `camera.upload_failed` event (dated note in `camera-evidence-design-handoff.md`).
