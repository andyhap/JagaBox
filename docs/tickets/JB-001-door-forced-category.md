# JB-001 — Add the `alarm.door_forced` category and rename the access label

| Status | Who | Depends on |
|---|---|---|
| done | Agent | — |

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
- 2026-11-25: owner decisions for the "Before starting" questions: `alarm.door_forced` goes first in the catalogue and routing list; its web trigger-rule text is "Fixed alarm rule"; Indonesian mobile labels are "Brankas dibuka paksa" (`alarm.door_forced`) and "Akses ditolak (3x gagal)" (`access.denied`). Also update every document that still said six categories or "not in the code yet", not only the ones listed above.
- 2026-11-25: code changed: API catalogue (new first entry, renamed label, header comment now points to `device-communication.md` section 3.1), web labels, mobile labels and EN/ID strings, and the API and web tests (seven categories in order, `alarm.door_forced` default On, routing accepts the new category and all seven at once, a route saved earlier still reads the same, an `alarm.door_forced` event is queued and sent by default). No schema change or migration. Web demo data and the Alerts / Camera handoff samples that say "RFID access denied" were left alone (illustrative data, not the catalogue).
- 2026-11-25: checks run (Bun 1.4.3 via `direnv exec .`): `bun run lint` pass; `bun run lint:mobile` pass; `bun run test` (web) 71 pass, 0 fail; `bun run build` (web) pass; `apps/api` `bun run typecheck` pass; `apps/api` `bun run test` with `TEST_DATABASE_URL` on the local, already migrated `jagabox_test` (4 of 4 migrations applied, none run by the agent) 181 pass, 0 fail, none skipped. `apps/mobile` `bunx tsc --noEmit` fails with one error in `src/features/settings/settings-screen.tsx` (`"/settings/notifications"` not a known route): the local, Git-ignored `.expo/types/router.d.ts` is stale (generated 17 Nov without that route) and the file was not touched by this ticket. The same type-check with `.expo/` left out, as on a clean CI checkout, passes. Running `expo start` once regenerates the route types.
- 2026-11-25: docs updated: `database.md` 2.9, `device-communication.md` 9, `api-contracts.md` 7 and 7.2, `architecture.md` open decision 6, `data-flow.md`, the 25 Nov note in `settings-notifications-design-handoff.md` (the Figma-derived sections are unchanged; the designer revision stays open), `CHECKLIST.md` (the browser-verified routing item now says 7 categories and that the new row was not re-checked in the browser), and `DOCUMENTATION-UPDATE.md`. Done.
