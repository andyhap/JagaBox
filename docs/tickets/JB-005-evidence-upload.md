# JB-005 — Evidence photo upload, storage, and Telegram photos

| Status | Who | Depends on |
|---|---|---|
| done | Agent + owner (migration) | JB-004 |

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
- 2026-11-30: owner decisions, settled before coding:
  - Failed uploads are detected by the server, not reported by the camera: a photo alarm (`alarm.door_forced`, `alarm.shock`, `alarm.access_failed`) sets `device_events.evidence_due_at` = `received_at` + 60 s; a check every 15 s, next to the connectivity sweep, claims overdue events and, only if the ESP32-CAM has an active key, writes a `camera.upload_failed` server event (Warning, on the ESP32-CAM) and queues category `camera.upload_failed` with the detail "No photo arrived from the ESP32-CAM within 60 s of the alarm.". The "Last photo upload" check in Device Diagnostics reads it.
  - `EVIDENCE_DIR`: required, absolute, no default, read by the API server only. On start the API creates it with mode `0700`, checks it is writable, and removes leftover `.incoming/*.part` files; files get mode `0600`; the key is `<yyyy>/<mm>/<uuid>.jpg` (UTC `received_at`, uuid = row id), never taken from the client; below 1 GB free an upload gets `503 storage_unavailable`. Docker/VPS: `/var/lib/jagabox/evidence` on a named volume mounted only into the API container, backed up with the database dump (`deployment.md`).
  - One photo per request: `POST /api/v1/device/evidence`, ESP32-CAM key only (ESP32 → `403`), raw `image/jpeg`, headers `X-Alarm-Reason` `PINTU`|`GUNCANG`|`AKSES`, `X-Capture-Id`, `X-Photo-Sequence` 1–3, optional `X-Captured-At` (implausible → `null`). Check order: header schema `422` → key `401`/`429`/`403` → `415` → `413` (over 300 KB by `Content-Length` or while reading) → `400` empty → `422` `fields.photo` (not a real JPEG: markers and SOF dimensions) → `429` quota of 60 photos per hour per board → `503` disk floor. The body is read only after the key check, unlike the JSON routes. `204` for a new photo and for a duplicate (board + `capture_id` + sequence).
  - Table `evidence_photos` (names approved), enums `alarm_reason` and `notification_kind`, columns `notification_deliveries.kind` and `evidence_id`; `evidence_photos.event_id` `ON DELETE SET NULL`.
  - Linking both ways on the server clock: a photo links to the latest matching alarm from the same safe within the previous 60 s (at most 3 per event); a later alarm links the waiting photos. Photos are sent to Telegram even when unlinked, under the category of their reason (`door_forced` → `alarm.door_forced`, `shock` → `motion.unexpected`, `access_failed` → `access.denied`), following routing.
  - Telegram `sendPhoto` (multipart, token only in the URL), caption `📷 SmartSafe · <label> · photo <n>` with the WIB time; a missing photo row or file fails the delivery with the new code `photo_unavailable`, not retried.
  - Retention 90 days by `received_at`: the file, then the row; month folders older than the retention plus one month are removed with any orphan file in them.
  - Diagnostics: `GET /api/v1/settings/device-connection` gains `last_photo_at` and `last_photo_failed_at`.
- 2026-12-01: code changed: `apps/api/prisma/schema.prisma` and migration `20261203000000_add_evidence_photos` (enums, table, the new columns, foreign keys, and hand-written checks on `capture_id` length, `sequence` 1–3, `byte_size` up to 307,200, `sha256`, dimensions 1–4096, the `storage_key` pattern, `kind`/`evidence_id` consistency, plus the partial index on `device_events.evidence_due_at`). New: `lib/evidence-store.ts` (directory, keys, atomic write via `.incoming`, free-space check, read, remove, month-folder cleanup), `lib/jpeg.ts` (structural JPEG check), `services/evidence.ts` (`recordEvidence`, `linkWaitingPhotos`, `EvidenceMonitor`). Changed: `routes/device.ts` (the route, header schema, quota), `lib/request.ts` (`readBinaryBody`), `lib/env.ts` (`readEvidenceDir`), `.env.example`, `lib/telegram.ts` (`sendPhoto`, 30 s timeout), `lib/notification-messages.ts` (`photoCaption`), `lib/event-catalogue.ts` (`camera.upload_failed`), `services/notifications.ts` (photo rows, `photo_unavailable`), `services/device-events.ts` (`evidence_due_at` and linking waiting photos), `services/device-registry.ts` (photo diagnostics), `services/cleanup.ts` (photos), `index.ts` (opens the store at start, runs the check every 15 s). Tests: `lib/evidence-store.test.ts`, `lib/jpeg.test.ts`, `services/evidence.test.ts` (new; the last one needs the database), `routes/device.test.ts` (evidence route, no database), and updates in `lib/notifications.test.ts`, `routes/notifications.test.ts`, `routes/device-connection.test.ts`, `services/device-events.test.ts`, `services/device-telemetry.test.ts`.
- 2026-12-01: the session was interrupted once (laptop shutdown) and resumed from the partial working tree. The review after resuming fixed a bug: the header schema stripped the other headers, `Authorization` included, so every upload would have got `401`; the schema now keeps additional headers.
- 2026-12-01: behaviour worth knowing, from the code: an `X-Captured-At` in the right format that is not a real date gets `422` after the key check; the quota counter lives in the API process, counts repeats and refused-for-space uploads too, and a restart clears it; a photo arriving more than 60 s after its alarm is stored and sent but not linked; the alarm's own text message and its photos are separate deliveries, and the delivery history response does not say which rows are photos; the photo check has no startup grace, unlike the Offline sweep; an alarm still gets `evidence_due_at` when the camera has no key, and the check then clears it without raising anything.
- 2026-12-01: migration applied by the agent, under the per-ticket exception in `docs/tickets/README.md`: the owner explicitly allowed the agent to apply this ticket's migration to the **local** dev and test databases. Applied with `bun run db:migrate:deploy`; `prisma migrate status`: 8 migrations, up to date on `jagabox_dev` and `jagabox_test`. Staging is not migrated; the owner applies it there.
- 2026-12-01: checks run: root `bun run lint` pass; `apps/api` `bun run typecheck` pass; `apps/api` `bun run build` pass (411 modules); `apps/api` `bun run test` without `TEST_DATABASE_URL` 220 pass, 223 skip, 0 fail; with `TEST_DATABASE_URL` pointing at `jagabox_test` 434 pass, 0 fail.
- 2026-12-01: open item: when reading a photo file fails with a disk error other than a missing file, the delivery stays `pending` and is retried after its 60 s claim lease without counting an attempt, so it never ends as `failed` and the cleanup never deletes it (`api-contracts.md` section 7.4, `CHECKLIST.md`). Owner to-do: add `EVIDENCE_DIR` (an absolute path outside any served folder, for example under `~/.local/share/jagabox/evidence`) to the local `apps/api/.env` before `bun run dev:api`, because the API refuses to start without it; add it to the staging environment and, when containers are deployed, the volume in `deployment.md` section 5.
- 2026-12-01: docs updated: `api-contracts.md` (status, 2.1, section 4 intro and device guard, 4.2.1 effects and detail lines, new 4.2.2 Evidence photos with the photo retry rule, "Photo upload failure messages", 7.3, 7.4, 8, 8.1, 9 rewritten, 10), `database.md` (status with eight migrations, section 1, 2.5, 2.7 rewritten, 2.10, ER sketch, question 6), `device-communication.md` (status, decisions table, 2, 3, 3.1, 4, 4.3, 6, 8, 10), `deployment.md` (new section 5, 3, 4), `data-flow.md` (status, 4, 5 rewritten, 8), `architecture.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`, dated notes in `camera-evidence-design-handoff.md` and `settings-device-connection-design-handoff.md` (Figma-derived text unchanged), tickets JB-008 and JB-009, and `docs/tickets/README.md`.
- 2026-12-01: status set to done (here and in the index): the code is verified and the database tests pass. JB-009 stays `blocked`, now only on the design revisions; JB-008's server side still waits on JB-006. Staging is not migrated yet. Not committed.
- 2026-12-01: the owner applied the migration to staging.
- 2026-12-01: open item closed: a disk read error other than a missing file (for example `EACCES`, `EIO`) now counts as one failed attempt of the photo delivery and is retried on the same schedule and limit as a retryable Telegram error, with `error_code` `photo_unavailable` while it waits and `failed` / `photo_unavailable` after the last retry; a missing row or file still fails at once without a retry. Only the error name and code are logged. Changed: `services/notifications.ts`; tests in `lib/notifications.test.ts` and `services/evidence.test.ts`; docs `api-contracts.md` 7.3 and 7.4, `database.md` 2.10, `device-communication.md`, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`. Checks: root `bun run lint` pass; `apps/api` `bun run typecheck` pass; `apps/api` `bun run test` without `TEST_DATABASE_URL` 221 pass, 225 skip, 0 fail; with `TEST_DATABASE_URL` pointing at `jagabox_test` 437 pass, 0 fail. No migration. Not committed.
