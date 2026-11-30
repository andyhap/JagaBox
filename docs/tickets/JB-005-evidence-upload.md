# JB-005 — Evidence photo upload, storage, and Telegram photos

| Status | Who | Depends on |
|---|---|---|
| ready | Agent + owner (migration) | JB-004 |

## Goal

Accept the alarm photos from the ESP32-CAM, store them privately on the server, link them to their alarm, and send them to the Telegram group.

## Read first

- `docs/system-design/device-communication.md` sections 6 and 8
- `docs/system-design/database.md` section 2.7 (`Evidence`)
- `docs/system-design/api-contracts.md` sections 7 and 9
- `docs/system-design/authorization.md` (who may view and delete photos)
- `apps/api/src/services/notifications.ts` and `apps/api/src/lib/telegram.ts`

## Before starting

- Agree how the camera reports a failed upload (still open; the "Last photo upload" check in Device Diagnostics, `device-communication.md` section 4.3, reads it), the file key layout, and the storage path setting (an environment variable such as `EVIDENCE_DIR`).
- The current 1 MB request limit is enough for one 300 KB photo per request; agree whether the camera sends one photo per request (proposed) or all at once.

## Scope

- `POST /api/v1/device/evidence` for the ESP32-CAM token only: JPEG only (check the file content, not just the type header), 300 KB per photo, at most 3 per alarm, with the alarm reason `PINTU`, `GUNCANG`, or `AKSES`.
- Store files in the private directory, never under a path the reverse proxy serves; store metadata in the database.
- Link photos to the latest alarm of the matching type from the same safe within 60 s, otherwise keep them unlinked.
- Extend the send queue with `sendPhoto` for alarm photos, keeping the Bot Token rules (no token in logs or stored errors).
- Delete files and rows 90 days after capture in the existing cleanup.
- `camera.upload_failed` reporting as agreed.

## Out of scope

- The Camera & Evidence screen and the read/delete routes for the apps (JB-009; the screen needs the revised design).

## Acceptance criteria

- A valid upload is stored, linked, and sent to Telegram; a non-JPEG, oversized, or ESP32-token upload is rejected.
- Files older than 90 days are removed with their rows.
- Tests cover validation, linking, cleanup, and the photo message path.

## Verify

- API tests with `TEST_DATABASE_URL`, `bun run typecheck` in `apps/api`, lint.

## Docs to update

- `api-contracts.md` sections 2.1, 7 (photos are now sent), and 9; `database.md` section 2.7; `apps/api/.env.example` if a setting is added; `CHECKLIST.md`.

## Log

- 2026-11-25: ticket created.
- 2026-11-30: JB-004 is done, so every dependency is done and this ticket is ready. Alarm events are stored in `device_events` (`database.md` section 2.5), which the 60 s photo-to-event link can use; the JB-004 migration is applied to the local dev and test databases, not staging yet.
