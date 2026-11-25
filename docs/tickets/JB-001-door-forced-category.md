# JB-001 — Add the `alarm.door_forced` category and rename the access label

| Status | Who | Depends on |
|---|---|---|
| ready | Agent | — |

## Goal

Bring the notification catalogue in code in line with the 25 Nov 2026 decisions: a seventh category for the forced-door alarm, and a clearer label for the access category.

## Read first

- `docs/system-design/device-communication.md` sections 3.1 and 9
- `docs/system-design/database.md` section 2.9
- `docs/system-design/api-contracts.md` section 7
- `docs/design/handoffs/settings-notifications-design-handoff.md`, including the note dated 25 Nov 2026 at the end

## Before starting

- The Figma frame has no row for the new category. Ask the owner where it goes in the routing list (proposed: first, because it is the most serious alarm) and its trigger-rule text on the web (proposed: "Fixed alarm rule").
- Ask the owner for the Indonesian mobile labels (proposed: "Brankas dibuka paksa" and "Akses ditolak (3x gagal)").

## Scope

- `apps/api/src/lib/notification-catalogue.ts`: add `{ code: 'alarm.door_forced', label: 'Safe forced open', defaultTelegram: true }`; change the `access.denied` label to `Access denied (3 failed attempts)`; update the header comment, which still says the mapping waits for the alarm table.
- Web labels: `apps/web/src/features/settings/notifications/notificationLabels.ts` and its test.
- Mobile labels: `apps/mobile/src/features/settings/notification-labels.ts`, `apps/mobile/src/lib/i18n/en.ts`, `apps/mobile/src/lib/i18n/id.ts`.
- API tests that count or list the categories (`apps/api/src/routes/notifications.test.ts`, `apps/api/src/lib/notifications.test.ts`).
- No migration is needed: categories are plain text in the database, checked only in code.

## Out of scope

- Mapping device events to categories in code (JB-004).
- Any other change to the Settings / Notifications layout.

## Acceptance criteria

- `GET /api/v1/settings/notifications` returns seven routing categories; `alarm.door_forced` defaults to On.
- `PUT /api/v1/settings/notifications/routing` accepts 1 to 7 entries (the limit follows the catalogue length).
- The web routing card and the mobile delivery history show the new label and the renamed one.
- Existing saved routes keep working.

## Verify

- `direnv exec . bun run test` (web), `direnv exec . bun run test:api` (with `TEST_DATABASE_URL` pointing at the `_test` database), `direnv exec . bun run lint`, `direnv exec . bun run lint:mobile`, `direnv exec . bun run build` (web type-check and build), `bun run typecheck` in `apps/api`, and `bunx tsc --noEmit` in `apps/mobile`.

## Docs to update

- `database.md` section 2.9 table (seven rows, no longer "not in the code yet"), `device-communication.md` section 9, `api-contracts.md` section 7 ("with 1 to 6 entries" becomes 7), the settings-notifications handoff note.
- `CHECKLIST.md`: the item "Tambah kategori notifikasi ke-7 …".

## Log

- 2026-11-25: ticket created.
