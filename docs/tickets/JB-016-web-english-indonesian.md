# JB-016 — English and Indonesian in the web app

| Status | Who | Depends on |
|---|---|---|
| done | Agent | — |

## Goal

Let a web app user switch every screen between English and Indonesian, as the mobile app and the landing page already allow.

## Read first

- `docs/frontend.md`, `docs/system-design/architecture.md` (frontend section)
- The existing patterns to follow:
  - Mobile: `apps/mobile/src/lib/i18n/` (`en.ts` is the key source; `id.ts` has the same keys; `useT()`, `{name}` parameters, and the device language until a choice is saved).
  - Landing: `apps/landing/src/language.ts` and `content.ts` (the EN/ID switch, `localStorage`, and the `lang` attribute and title).
- Existing web code: `apps/web/src/components/layout/PageHeader.tsx` (where `ThemeToggle` sits), `apps/web/src/lib/theme.ts` (how a browser choice is stored), `apps/web/src/lib/formatTime.ts` (fixed `en-GB` formats), and every screen under `apps/web/src/features/`.

## Before starting

Owner decisions on 1 Dec 2026:

- **Scope:** the web app only (`apps/web`). Mobile already has both languages; the landing page has its own switch.
- **Storage:** the choice is kept in the browser (`localStorage`) only. No API, database, or migration change.
- **Default:** follow the browser language. A browser language starting with `id` gives Indonesian; anything else gives English. The saved choice wins once set. This differs from the landing page, which defaults to English.
- **Switch:** an EN/ID switch in the landing page's style, placed in the web app header next to the theme toggle. The owner approved this as an exception to the "no screen without a Figma design" rule, for this control only.

Still to settle with the owner before coding:

- The Device Connection status and diagnostic labels are Indonesian in both languages today, by the JB-011 decision (for example `Belum terhubung`, `Menunggu brankas`). Should English mode translate them?
- How to show API error messages. The server sends plain English text. Should the web translate known error codes and keep the server text only as a fallback?
- Whether the work is split into two sessions, for example the shell, login, and Settings first, then Dashboard, Monitoring, Alerts & Events, and Camera & Evidence. The web app has about 60 component files.

## Scope

- A small typed dictionary module in `apps/web` following the mobile pattern: `en` is the key source, `id` must have the same keys, a hook for components, and `{name}` parameters. No new dependency; `bun.lock` stays unchanged.
- Move every user-facing string in `apps/web` into it: labels, buttons, dialogs, empty, loading, and error states, sample data, page titles, and `aria-label`s. Brand and product names stay as they are (SmartSafe, JagaBox, RFID, ESP32, ESP32-CAM, Telegram, Device ID values).
- Reuse the mobile wording for the same terms where the meaning is the same, so the two apps read alike.
- Date and time formats follow the chosen language (`formatTime.ts`), keeping WIB.
- Set `<html lang>` and the document title on change. Switching takes effect immediately, without a reload.
- If storage is blocked, the browser language applies and the switch still works for the visit.

## Out of scope

- The API, Telegram messages (plain English, decided 7 Nov 2026), the mobile app, and the landing page.
- A language setting stored on the user account.

## Acceptance criteria

- Both languages cover every screen. No hard-coded user-facing text is left in components, apart from the brand and product names above.
- A test fails if `id` misses a key that `en` has, or if a value is empty.
- The choice persists across reloads, and the first visit follows the browser language.
- Layouts hold in both languages at the widths the designs use. Longer Indonesian texts do not break buttons, tabs, or cards.

## Verify

- `direnv exec . bun run test` (web), `direnv exec . bun run lint`, `direnv exec . bun run build`.
- The owner checks a few screens in both languages in the browser. The agent records which screens it could not check.

## Docs to update

- `architecture.md` (frontend), `docs/frontend.md` if it describes copy, `README.md` if it lists web features, `CHECKLIST.md`, `DOCUMENTATION-UPDATE.md`.

## Log

- 2026-12-01: ticket created. Owner decisions: web only, browser storage, browser language as the default, and an EN/ID switch in the landing style in the header (approved exception to the Figma rule).
- 2026-12-01: owner answers to the open questions: (1) English mode translates the Device Connection status and diagnostic labels too (Indonesian mode keeps the JB-011 texts). (2) The web translates known API error codes and shows the server text only as a fallback. (3) The work is split into two stages, each verified and committed on its own: stage 1 is the language module, the EN/ID switch, the shell (sidebar and header), Login, Forgot password, and Settings; stage 2 is Dashboard, Monitoring, Alerts & Events, and Camera & Evidence. Nothing is left to settle.
- 2026-12-01: stage 1 implemented: the dictionary in `apps/web/src/lib/i18n/` (`en.ts` is the key source, `id.ts` is typed against it, `useT()` in components, `getT()` outside them, `{name}` parameters, choice in `localStorage` key `smartsafe-language` inside try/catch, browser language as the default, `<html lang>` and the tab title follow the language), the EN/ID switch (`LanguageToggle`) before the theme toggle, and both languages for the shell, Login, Forgot password, all three Settings tabs, the 404 page, and the shared Pagination and Clear filters controls. English Device Connection labels: `Not connected`, `Warning`, `No data`, `No new PIN yet`, `Waiting for the safe`, `Applied`, `Using the firmware default PIN`; Indonesian keeps the JB-011 texts. Known API error codes and known field messages are translated (`lib/api/localize.ts`); unknown ones show the server text. Dates follow the language (en-GB or id-ID), 24-hour, WIB.
- 2026-12-01: stage 1 checks: `direnv exec . bun run test` 140 pass, 0 fail (new `i18n.test.ts` fails on a missing or empty `id` key; `localize.test.ts`); `direnv exec . bun run lint` pass; `direnv exec . bun run build` pass. Not checked in a browser (the agent has none): the header switch at desktop and phone width, the sidebar item `Peringatan & Kejadian` wrapping, Login and Forgot password, the Settings tabs and dialogs, the Device Connection buttons and cards in Indonesian, the tab title and `<html lang>` on switch, and persistence across a reload. Stage 2 (Dashboard, Monitoring, Alerts & Events, Camera & Evidence) is still English apart from the shell around them.
- 2026-12-01: the owner checked the stage 1 screens in the browser in both languages: they look right.
- 2026-12-01: stage 2 implemented: Dashboard, Monitoring, Alerts & Events, and Camera & Evidence in both languages, including their sample data (about 270 new keys each in `en.ts` and `id.ts`). The wording reuses the mobile app where the meaning is the same (`Dasbor`, `Pemantauan`, `Peringatan & Kejadian`, `Kamera & Bukti`). New `lib/formatNumber.ts`: readings use the language's decimal mark (`27.4` in English, `27,4` in Indonesian). Dates follow the language and stay WIB. Dropdown filters now compare fixed codes and show translated names (the sources became codes); free-text search matches the text shown in the current language. The footer key `notifications.footer` is renamed `common.footerPreview`. Product and part names are unchanged in both languages. `index.html` keeps `lang="en"` and its title until the app loads.
- 2026-12-01: stage 2 checks: `direnv exec . bun run test` 147 pass, 0 fail (12 files); `direnv exec . bun run lint` pass; `direnv exec . bun run build` pass.
- 2026-12-01: not verified (the agent has no browser), open for the owner as for JB-011: the stage 2 screens in both languages: Dashboard, Monitoring, the Alerts & Events filter toolbar widths (for example `Semua jenis kejadian`), and the Camera & Evidence detail label column and pills.
- 2026-12-01: known limitation: `View event log` on Camera & Evidence passes the event title in the current language as the search text. If the language is switched afterwards, the search box keeps the old text, so the list can look empty until the search is cleared.
- 2026-12-01: ticket `done`; the owner's stage 2 browser check is the only open item (`CHECKLIST.md`).
- 2026-12-01: the owner checked the stage 2 screens in the browser in both languages: they look right. Every browser check for this ticket is done.
