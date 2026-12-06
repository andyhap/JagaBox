# Documentation update manifest

Updated from the owner-provided `JagaBox(3).zip`.

## Confirmed decisions synchronized
- PostgreSQL database engine.
- Hybrid authentication: Web = HTTPS + HttpOnly Cookie; React Native CLI = HTTPS + Bearer opaque token.
- Shared server-side PostgreSQL sessions; store only token hashes.
- One Master account per SmartSafe installation/workspace.
- Master creates Member accounts with temporary passwords.
- Member must change temporary password on first login.
- Member permissions are read-only.
- Member removal is soft delete/deactivation.
- Sole Master cannot be removed through account management.

## Files added
- `docs/system-design/authentication.md`
- `docs/system-design/authorization.md`
- `docs/DOCUMENTATION-UPDATE.md` (this change manifest)
- `docs/design/handoffs/settings-account-design-handoff.md`
- `docs/design/handoffs/settings-notifications-design-handoff.md`

## Files updated
- `docs/system-design/architecture.md`
- `docs/system-design/database.md`
- `docs/system-design/api-contracts.md`
- `docs/system-design/data-flow.md`
- `docs/backend.md`
- `CHECKLIST.md`
- `README.md`
- `PROJECT_STRUCTURE.md`
- `docs/design/README.md`
- `docs/design/handoffs/login-design-handoff.md`
- Notification-specific sections in `docs/system-design/architecture.md`
- Notification-specific sections in `docs/system-design/api-contracts.md`
- Notification-specific sections in `docs/system-design/data-flow.md`
- Notification-specific sections in `docs/system-design/database.md`

Additional contract coverage: proposed profile read/update and change-password endpoints; optional account audit-log model is documented as recommended, not mandatory.

## Decisions added on 1 Nov 2026
- Hosting: one VPS for the web, API, and PostgreSQL, on one domain with the API under `/api`. This replaces Vercel as the hosting candidate.
- ORM and migrations: Prisma. Local development uses a separate PostgreSQL install.
- Master bootstrap: one-time protected CLI command.
- Email: unique among active accounts, read-only until a verification flow exists.
- Temporary password: server-generated, shown once, expires after 24 hours.
- Password policy: minimum 12 characters.
- Sessions: 7 days, or 30 days with Remember me, no idle timeout, multiple devices allowed. A password change revokes other sessions.
- Cookie: `SameSite=Lax`, host-only, `Path=/api`, with a CSRF token in a request header.
- Member can change their own password at any time, but cannot edit their name or email.
- Change password is a modal in Settings. The required first-login form is an overlay on `/login`.
- Login uses `client_type`; `/auth/me` holds session state and `/profile` holds form data.
- Recovery email provider: Resend, called through its HTTP API from the backend, sending from `no-reply@malp.web.id`.
- Recovery code: 10-minute lifetime, 5 attempts, 60-second resend cooldown.
- Recovery request rate limit: 5 per hour, per email and per IP.
- New-password step: overlay on `/forgot-password`. A completed reset revokes all sessions and returns the user to `/login`.

## Decisions added on 2 Nov 2026
- Recovery grant: 10 minutes, one use.
- An account with a temporary password cannot use recovery, including after it expires. The Master recreates the account.
- Recovery requests must match the account name, ignoring case and spacing.
- Login rate limit: 5 attempts per 15 minutes per email and IP, and 20 per IP.
- Deactivated accounts are kept with no scheduled cleanup.
- The sender domain is `malp.web.id`.
- Mobile uses Expo (React Native) by team decision. This replaces React Native CLI in the line above.
- The repository is a monorepo: `apps/web`, `apps/api`, and `apps/mobile` are Bun workspaces with one root `bun.lock`. The VPS installs only the web and the API.
- License: MIT, copyright `JagaBoxDev`. The repository will become public as a team portfolio.
- Design handoffs moved to `docs/design/`, and this manifest moved to `docs/`. Older entries above may name earlier locations.

## Explicitly left unresolved
- PostgreSQL version, backups, domain name, reverse-proxy software, and API process manager.
- Token rotation.
- Email-change verification flow and Member reactivation.
- Device API route shapes and payload fields, Safe PIN password re-authentication/data format, and payload details for the health checks (see `device-communication.md` section 4.3 and `api-contracts.md` section 8).
- Notification backend details still to be decided: Bot Token storage/rotation, final API payloads, delivery status semantics, history retention, message templates, retries, and full-history navigation.
- All previously TBD IoT/device/firmware/notification/evidence/deployment decisions not superseded by the Settings / Notifications handoff.

The manifest above records documentation decisions. Implementation status lives in `CHECKLIST.md`.

## Settings Notifications handoff added on 7 Nov 2026

- Added `docs/design/handoffs/settings-notifications-design-handoff.md` for Figma frame `Settings / Notifications / Desktop - 1440` (node ID `65:1464`).
- The notification integration scope is Telegram only: one bot configuration and one Telegram group destination. Discord and multiple-group/channel management are out of scope.
- Added the `Delivery history` card with illustrative summary and recent sample rows. Production counts and records must come from verifiable backend delivery data.
- Notification routing exposes only Telegram and changes delivery selection only; alarm thresholds and trigger rules remain fixed.
- Updated the notification-specific sections of architecture, API contracts, data flow, and database design to remove Discord as a planned destination and reflect the single Telegram group scope.
- Bot Token storage/rotation, final API payloads, delivery status semantics, history retention, retry policy, and full-history navigation remain unresolved.
- The existing screenshot `docs/design/reference/settings-notification-reference.png` already matches the updated Figma frame and was retained.
- No other handoff, settings tab, repository structure, or unrelated documentation section was changed.

## Landing Page handoff added on 7 Nov 2026

- Added `docs/design/handoffs/landing-page-design-handoff.md` for the public JagaBox landing page on Figma page `05 Landing Page`.
- One handoff covers all three responsive frames: Desktop 1440 (`214:3`), Tablet 768 (`214:620`), and Mobile 390 (`214:1233`).
- The handoff follows the latest owner revision: light-only landing page, GitHub as the only external CTA, and no Sign in, `See the features`, or `Live demo` button.
- The handoff records the current light visual treatment and soft purple shadow values aligned with the SmartSafe Dashboard.
- No screenshot assets were added; manual export filenames are documented in the handoff.
- No existing handoff, Settings Notifications documentation, system-design document, or unrelated repository structure was changed.

## Landing Page handoff revised on 7 Nov 2026

Owner decisions recorded after reviewing the handoff against the repository:

- The three frame exports are now in `docs/design/reference/landing-page-{desktop,tablet,mobile}-reference.png`.
- The landing page is a separate static app in `apps/landing/`, deployed to Vercel so it stays online when the VPS is down. It is not a page of `apps/web`, and it has no API, login, cookie, or form.
- The repository is private for now: GitHub buttons and the MIT License link read their URL from one constant and stay visibly disabled ("Repository coming soon") until it is filled in.
- The real JagaBox logo replaces the round `J` placeholder; tablet uses the hamburger menu like mobile; shadows use the Dashboard tokens (`--shadow-soft`, `--shadow-panel`).
- All EN/ID copy now lives in the handoff, including the feature translations from the removed brief and the Tech and FAQ subtitles that appeared only in the frame (ID marked as proposed).
- The Demo subtitle says "sending a Telegram test message" until device notifications work.
- Screenshot areas show a clear "Screenshot coming soon" placeholder until real screenshots exist.
- `architecture.md`, `PROJECT_STRUCTURE.md`, and `CHECKLIST.md` record the landing app as planned.


## Updates on 25 Nov 2026

Mostly a status sync. New owner decisions: the GHCR deploy choices in `deployment.md` and the device communication decisions in `device-communication.md` (the device-related items below). Older entries above are kept as written.

- The notification decisions of 7 Nov 2026 are implemented (Telegram settings, test message, routing, delivery history, send queue, and the Settings / Notifications web page). The line "Notification backend details still to be decided" under "Explicitly left unresolved" is superseded, except for what is still open: Bot Token rotation (the Master replaces the token by hand) and mapping device events to routing categories, which waits for the official alarm table and event ingestion.
- The staging deploy files (`apps/api/Containerfile`, `.containerignore`, `deploy/staging/`) were removed from `main` and kept on the local `staging` branch as a backup, to be revisited later. The one-VPS hosting decision and the database role design are unchanged.
- The repository now ships `shell.nix` and `.envrc` (direnv), which pin Bun 1.4.3 and provide the Prisma engines; see `AGENTS.md` section 5.
- All four migrations are applied to the staging database (`prisma migrate status`, 25 Nov 2026). Production is not set up.
- `README.md`, `CHECKLIST.md`, `PROJECT_STRUCTURE.md`, and the status lines in `docs/system-design/` were synced with the code.
- The mobile app gained a read-only Telegram delivery history in Settings > Notifications for Master and Member (merge of `feat/mobile-delivery-history`). Telegram setup, test messages, and routing stay on the web. `architecture.md`, `PROJECT_STRUCTURE.md`, `README.md`, `apps/mobile/README.md`, and `CHECKLIST.md` were updated to match.
- The project owner verified the three landing-page browser checks on 25 Nov 2026 (1440/768/390, scroll and reveal animations, theme switching and dark-mode contrast); `CHECKLIST.md` records them as done.
- A second full pass compared every document with the code and corrected factual details only: route lists, table lists, test counts, root scripts, file descriptions, and the `bot_token` format. No design decision changed.
- Two new documents record work in progress so it can continue on any machine: `docs/system-design/device-communication.md` (PROPOSAL for ESP32/ESP32-CAM to API communication over HTTPS, not decided) and `docs/system-design/deployment.md` (DRAFT plan for prebuilt GHCR images; the trigger, tags, package visibility, and compose file were decided by the owner, the rest is open). `architecture.md`, `api-contracts.md`, `PROJECT_STRUCTURE.md`, `README.md`, and `CHECKLIST.md` link to them.
- Device communication, decided by the project owner on 25 Nov 2026: HTTPS `POST` from the ESP32 and ESP32-CAM to the API, normal Wi-Fi, existing Arduino firmware, and a per-board token flashed from a Git-ignored `secrets.h`. Payloads, intervals, offline handling, and the camera link stay a proposal in `device-communication.md`. `architecture.md`, `data-flow.md`, `api-contracts.md`, `README.md`, and `CHECKLIST.md` were updated. The GHCR deploy work is postponed.
- Fixed alarm and access rules from the hardware team (25 Nov 2026), now in `architecture.md` section 6.1: card then 4-digit PIN on four buttons; alarms on a forced door, a shock above 0.35 g, or the third failed access; no temperature alarm; `SHT31 125°C` is the sensor range; lock state is software only. Device communication is mostly decided (`device-communication.md`): 30 s heartbeat with Offline after 90 s, 60 s telemetry, NTP, an offline event buffer, UART to the camera, and photos uploaded to the API and sent to Telegram by the server. The `environment.threshold` category is kept by the owner's choice. `data-flow.md` and `CHECKLIST.md` were updated.
- Safe PIN (25 Nov 2026): 6 digits set by the Master on the web, synced to the ESP32 through the heartbeat, and checked on the ESP32. The hardware team's server-checked variant was not chosen because it would make opening depend on the internet and let the server decide to open. Recorded in `architecture.md` section 6.1, `device-communication.md` section 4.2, and `CHECKLIST.md`.
- Temperature and humidity notifications (25 Nov 2026): the server checks telemetry and notifies above 45 °C for two readings or above 80 % RH for an hour, with re-arm below 40 °C and 75 % RH. Starting values, recorded in `device-communication.md` section 9.
- Device communication finalized (25 Nov 2026): event catalogue and severities, event-to-category mapping, a new seventh category `alarm.door_forced` (default On, not in the code yet), device token format, photo-to-event linking, upload limits, photo storage on the VPS for 90 days, photo access for Master and Member, polling every 15 s, and Stale after 3 min. `device-communication.md` is now marked DECIDED; `architecture.md`, `database.md`, `api-contracts.md`, `data-flow.md`, and `CHECKLIST.md` were updated.
- Audit pass (25 Nov 2026): earlier 25 Nov entries above that describe device communication as a PROPOSAL or only partly decided, and that mention a 4-digit PIN, are superseded by the later entries (`device-communication.md` is DECIDED; the PIN becomes 6 digits set by the Master). Inconsistencies left in `architecture.md`, `data-flow.md`, `database.md`, `api-contracts.md`, `authorization.md`, `deployment.md`, `README.md`, `PROJECT_STRUCTURE.md`, and `CHECKLIST.md` were fixed. `authorization.md` gained the new permissions (safe PIN, device tokens, evidence photos). The design handoffs got a dated "needs design revision" note instead of a redesign. The label "RFID access denied" will be renamed "Access denied (3 failed attempts)" together with the seventh category (decided, not in code). The default PIN number was removed from all documents; they now say "the default PIN from the firmware". The Telegram notice on PIN change and the rule that telemetry is dropped before events were removed. The landing copy now says the safe opens with a card followed by a PIN on the buttons.
- Added `docs/tickets/` (25 Nov 2026): one work ticket per session (JB-001 to JB-010), committed to Git so every machine sees them. The README there explains the workflow and the project rules for each session. `CHECKLIST.md` stays the status overview; `README.md` and `PROJECT_STRUCTURE.md` link to the folder.
- Ticket JB-001 done (25 Nov 2026): the seventh notification category `alarm.door_forced` ("Safe forced open", default On) and the label "Access denied (3 failed attempts)" are now in the API catalogue, the web Settings / Notifications labels, the mobile delivery history labels, and the tests. Owner decisions for it: the new category is first in the routing list, its web trigger-rule text is "Fixed alarm rule", and the Indonesian mobile labels are "Brankas dibuka paksa" and "Akses ditolak (3x gagal)". `PUT /api/v1/settings/notifications/routing` now accepts 1 to 7 entries. No migration was needed. The "not in the code yet" / "not in code" notes in the earlier 25 Nov entries above are superseded. `database.md`, `device-communication.md`, `api-contracts.md`, `architecture.md`, `data-flow.md`, the dated note in `settings-notifications-design-handoff.md`, and `CHECKLIST.md` were updated; the Figma frame still needs the designer's revision.


## Updates on 29 Nov 2026

- Settings / Device Connection content decided by the project owner: one page with five sections (Registered Devices with one logical SmartSafe, Device Components for the ESP32 Controller and ESP32-CAM, Device Provisioning for Device Keys, Device Diagnostics with health checks only, and Safe PIN). No Wi-Fi or endpoint settings and no Test Sensor button, because the server cannot reach a board. A Member sees status only. Rotating or revoking a Device Key asks for the Master's password again. Recorded in `device-communication.md` section 4.3; `architecture.md`, `api-contracts.md`, `data-flow.md`, `database.md`, `authorization.md`, `docs/design/README.md`, and `CHECKLIST.md` were updated. The Figma design is being revised from this list.
- Tickets: JB-002 is marked blocked on that design (it was paused on 25 Nov 2026) and now records the owner's earlier API decisions; JB-006 records where the PIN screen goes; new JB-011 covers the web page.
- Correction the same day: Device Diagnostics first listed the latest sensor values, which repeated Dashboard and Monitoring. The owner chose health checks instead (telemetry received, sensors reporting, device clock, safe PIN in sync, last photo upload), with per-module details kept in the Device Components cards. `device-communication.md` section 4.3, `architecture.md`, `api-contracts.md`, `CHECKLIST.md`, and tickets JB-003, JB-005, and JB-011 were updated.

## Settings / Device Connection handoff added on 30 Nov 2026

- Added `docs/design/handoffs/settings-device-connection-design-handoff.md` for the Figma frame `Settings / Device Connection / Desktop - 1440` on page `04 Dashboard Desktop`, node `65:1823`. The handoff covers only this Settings tab and follows the five approved sections.
- Updated `docs/design/README.md` with the new handoff, frame/node index, folder structure, and the current design/implementation boundary. No separate PNG reference was added; the Figma frame remains the visual source.
- The approved Device Components cards show heartbeat, firmware, RSSI, and `Device Status` (Online/Offline). Device Key configuration state appears in Device Provisioning only.
- `Last Sync (Controller)` uses the ESP32 Controller heartbeat as the main-board timestamp; the per-module connection state is shown separately as Device Status.
- Device Diagnostics uses five health checks, no sensor values, and a 2–2–1 desktop card grid. Cards use the existing borderless soft-shadow treatment. The sidebar stays fixed while the content area on the right scrolls vertically.
- Updated only related source/index/ticket references: `device-communication.md` section 4.3, `api-contracts.md` section 8, the Device Connection entries in `architecture.md` and `data-flow.md`, `authorization.md`, tickets JB-002, JB-006, JB-011, and `docs/tickets/README.md`.
- The Device Connection design dependency is resolved, but the page is not implemented. Device API routes/payloads, the logical SmartSafe/component schema, Safe PIN storage/data format, and selected re-authentication decisions remain open. JB-011 remains blocked on JB-002, JB-003, and JB-006.
- Later on 30 Nov 2026, the owner added the full-page reference image `docs/design/reference/settings-device-connection-reference.png` (1440 × 1199), so the line above saying no PNG was added is superseded. Owner decisions the same day: Device ID `JB-SAFE-` + 4-digit sequence; a SmartSafe row, one permanent row per component, and a separate Device Key history (the active-key index moves to the key table); Active while the ESP32 Controller has a valid key; Create also asks for the Master's password; a third Device Status `Belum terhubung` and a third PIN sync status `Belum ada PIN baru`; no `Master Only` badge; the sidebar keeps its icons. The handoff now says its mockup data is illustrative where it contradicts these rules. JB-002 is `ready`. Updated: the handoff, `docs/design/README.md`, `device-communication.md`, `database.md`, `api-contracts.md`, `authorization.md`, `architecture.md`, `data-flow.md`, `settings-notifications-design-handoff.md` (scope line), `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, and tickets JB-002, JB-006, JB-011.

## Ticket JB-002 on 30 Nov 2026

- Ticket JB-002 code done (30 Nov 2026), owner verification pending: the device registry (`smart_safes`, `device_components`, `device_keys`, enum `device_component_kind`, migration `20261130000000_add_device_registry`), Device Keys (`jbx_dev_…`, SHA-256 hash only, one active key per board), the device guard for `/api/v1/device/*` with `GET /api/v1/device/whoami`, and the Device Connection settings routes under `/api/v1/settings/device-connection`. The ticket stays `in-progress` because `docs/tickets/README.md` defines `done` as finished and verified: the migration is not applied to any database and the 27 new database tests have not run. The owner applies the migration and runs the API tests; then JB-002 becomes `done`.
- Owner decisions the same day: the table, enum, route, error-code, and audit-action names above; Register asks for no password but is audited; the SmartSafe name is always `SmartSafe`; `whoami` returns `{ id, kind, name, device_id }`; a Member's status response leaves out the Device Key state; the status read route is part of JB-002; Last Sync is the ESP32 Controller heartbeat; a SmartSafe can later be deregistered and registered again with the next number, but deregistering needs a design and its own ticket (open in `CHECKLIST.md`).
- Behaviour recorded from the code: the same `401` body for every device token failure; 30 failed attempts per IP per 15 minutes, checked before the database lookup; 120 requests per board per minute; `429 rate_limited` with `Retry-After`; an optional per-route board requirement (`403 forbidden`) for JB-005 and JB-006; key routes need `current_password` (wrong is `422` on `current_password`, 5 failed attempts per Master per 15 minutes); with no SmartSafe the status is `{ smart_safe: null, components: [] }`; a `not_connected` board still returns its stored values; a lost Register race may consume a sequence number.
- Corrections: `device-communication.md` section 4.3 said Rotate and Revoke both leave the safe Offline until reflashed. After Revoke the board shows `Belum terhubung`, and the SmartSafe becomes Inactive if it was the ESP32 Controller; Offline applies after Rotate until the board is flashed with the new key. The placeholder `SmartSafe 01` in `database.md` section 2.3 is gone (the name is `SmartSafe`); the same text in the Dashboard, Monitoring, Alerts & Events, and Camera & Evidence handoffs is a Figma device chip and was left alone.
- New open point for JB-003: which board going Offline raises `device.connectivity`, and a `Belum terhubung` board must not produce a "reconnected" notification (`device-communication.md` sections 5 and 10, `CHECKLIST.md`).
- Updated: `api-contracts.md` (status, 2.1, section 4, section 8, error list), `database.md` (status, 1.1, 2.1.2, 2.3, ER sketch), `device-communication.md`, `authorization.md`, `architecture.md`, `data-flow.md`, a dated note in `settings-device-connection-design-handoff.md` (Figma-derived text unchanged), `docs/design/README.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, ticket JB-002, and `docs/tickets/README.md`. The "Explicitly left unresolved" line about device API route shapes near the top of this file, and the line in the 30 Nov handoff entry saying the device routes and the SmartSafe/component schema remain open, are superseded for registration, status, and Device Keys; heartbeat, telemetry, events, evidence, and Safe PIN routes are still open.
- Later on 30 Nov 2026: the project owner applied the migration to the development and test databases (staging not yet), and the API tests passed against `jagabox_test` (221 pass, 0 fail, including the 27 device database tests). JB-002 is `done` and JB-003 is `ready`. The owner then applied it to staging the same day. Last Sync now follows the ESP32 Controller heartbeat only. This supersedes the "verification pending" and "not applied" wording in the lines above.

## Ticket JB-003 on 30 Nov 2026

- Ticket JB-003 code written (30 Nov 2026), owner verification pending: `POST /api/v1/device/heartbeat`, `POST /api/v1/device/telemetry`, the Offline sweep with its `device.connectivity` messages, 90-day telemetry retention, and diagnostics facts in the Device Connection status. Migration `20261201000000_add_heartbeat_and_telemetry` is prepared but not applied to any database, and the database tests (15 new in `services/device-telemetry.test.ts` and the updated `routes/device-connection.test.ts`) have not run. The ticket stays `in-progress` until the owner applies the migration to the dev and test databases and the API tests pass with `TEST_DATABASE_URL`; staging follows.
- Owner decisions the same day: the heartbeat is its own route for both boards (`firmware_version`, `rssi_dbm`, optional `uptime_s` not stored, optional `applied_config_version` for JB-006), answered with `{ "config_version": 0 }` until JB-006; telemetry is ESP32 Controller only (camera `403`) with optional `occurred_at`, nullable `temperature_c` and `humidity_pct` for an invalid SHT31 reading, `door` `open`/`closed`, `lock` `locked`/`unlocked`, answered with `204`; the field is `occurred_at`, not `measured_at`; bodies over 2 KB get the new `413 payload_too_large` and unknown fields are ignored; both boards raise `device.connectivity` separately, with the board named in the detail line; the state is kept in `device_components.connectivity` (`not_connected`, `online`, `offline`), reset to `not_connected` by Revoke and left alone by Rotate, so a `Belum terhubung` board never sends "reconnected"; the sweep runs every 15 s after a 90 s startup grace, and each offline and reconnect is queued exactly once in the same transaction as the state change; telemetry is kept 90 days by the existing cleanup job, with no heartbeat history; `GET /api/v1/settings/device-connection` returns `diagnostics: { last_telemetry_at, sensors_reporting, device_clock_synced }` to Master and Member as raw facts for JB-011.
- Behaviour recorded from the code: the body checks (415, 413, 400, and schema 422) run before the device key check, reveal no stored data, and do not count toward the failed-key limit; an `ApiError` thrown while parsing the body keeps its own status and code; number fields must be JSON numbers (numeric strings are refused); an `occurred_at` more than 5 min ahead of the server or before 2026-01-01 gets `422`; Online/Offline in the status read still follow the 90 s rule on `last_seen_at`, while the stored state decides `not_connected`; Stale is left to the apps.
- Corrections: `api-contracts.md` listed `event_id` idempotency for telemetry; it applies to events only. The illustrative telemetry body with `measured_at` and a `readings` array in `api-contracts.md` section 4.1, and `measured_at` in `database.md` section 2.4, are replaced by the real contract. `device-communication.md` section 10 items 1 (heartbeat fields and route shape) and 6 (which board raises `device.connectivity`) and `database.md` questions 2 (reading history) and 7 (heartbeat history) are answered.
- Updated: `api-contracts.md` (status, 2.1, section 4 rewritten with 4.1 Heartbeat and 4.2 Telemetry, 8, 8.1, 8.2, 8.3, section 10 with `413`), `database.md` (status with six migrations, section 1, 2.3, 2.4 rewritten, ER sketch, questions 2 and 7), `device-communication.md` (status, decisions table, 2, 3, 4.2, 4.3, 5, 9, 10), `data-flow.md` (status, 3, 4, 8), `architecture.md`, a dated note in `settings-device-connection-design-handoff.md` (Figma-derived text unchanged), `docs/design/README.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, ticket JB-003, and `docs/tickets/README.md`. The "Explicitly left unresolved" line about device API route shapes near the top of this file is now superseded for heartbeat and telemetry as well; the event, evidence, and Safe PIN routes are still open.
- Later on 30 Nov 2026: the project owner applied the JB-003 migration to the development and test databases (staging not yet), and the API tests passed against `jagabox_test` (282 pass, 0 fail). JB-003 is `done`; JB-004 and JB-006 are `ready`. This supersedes the "not applied" and "tests have not run" wording for JB-003 above.

## Ticket JB-004 on 30 Nov 2026

- Ticket JB-004 done (30 Nov 2026): `POST /api/v1/device/events` for the ESP32 Controller (the camera gets `403`), idempotent on `event_id`, answered with `204` for a new event and for a repeat; the event-to-category mapping in `apps/api/src/lib/event-catalogue.ts`, with Telegram messages queued in the same transaction as the event row; the server's own events stored as rows (`device.offline`, `device.online`, `environment.temperature_high`, `environment.humidity_high`); the server-side temperature and humidity notifications; and 365-day event retention in the existing cleanup job. Migration `20261202000000_add_device_events` adds the enum `event_severity`, the table `device_events`, and the columns `device_components.temperature_alerted_at` and `humidity_alerted_at`.
- Owner decisions the same day: the body `{ event_id, code, occurred_at?, payload? }` with `event_id` 1 to 64 characters from `[0-9A-Za-z._:-]`, unique per board (the firmware should use a ULID); one event per request; the payload fields per code (`method` required for `access.denied` and optional for `alarm.access_failed` and `alarm.cleared`, optional `peak_g` 0 to 16 for `alarm.shock`), with other keys dropped and never stored and an empty payload stored as `null`; an implausible `occurred_at` stored as `NULL` instead of `422` (unlike telemetry), while a malformed one is still `422`; the table, enum, and index names; 365-day retention; the server events as rows; the environment rules (strict comparisons, `null` readings skipped, a gap over 3 min breaks a run, the server clock, claimed even when routing or Telegram is off); detail lines without RFID identifiers or PIN digits; and the firmware retry rule (`2xx` remove, `400`/`413`/`415`/`422` drop, `401`/`429`/`5xx`/network keep and retry with backoff, `403` wrong board key).
- Behaviour recorded from the code: a payload that is not a JSON object gets `422` after the device key check, because Elysia's object schemas would coerce it; a repeat with a different code or payload is ignored, the first stored wins; the message time is `occurred_at` when stored, otherwise `received_at`; `access.granted`, `access.denied`, and `alarm.cleared` are stored but never notify; a delivery row has no foreign key to its event.
- Migration exception: `docs/tickets/README.md` says agents never apply migrations. For this ticket the owner explicitly allowed the agent to apply the migration to the local dev and test databases; the agent ran `db:migrate:deploy` (`prisma migrate status`: 7 migrations, up to date on `jagabox_dev` and `jagabox_test`). Staging is not migrated yet; the owner applies it.
- Checks: root lint pass; `apps/api` typecheck and build pass; `apps/api` tests without `TEST_DATABASE_URL` 160 pass, 200 skip, 0 fail; with `TEST_DATABASE_URL` pointing at `jagabox_test` 352 pass, 0 fail, including 23 database tests in `services/device-events.test.ts`. JB-004 is `done`, JB-005 is `ready`, and JB-009 stays `blocked` on JB-005 and the design revisions.
- Corrections: the illustrative event body with `device_id` in `api-contracts.md` section 4 is replaced by the real contract in the new section 4.2.1 (sections 4.3 onward keep their numbers). `database.md` section 2.5 no longer describes a conceptual `Event`; it describes `device_events`, which also holds the server events. The Device Diagnostics NTP check keeps reading telemetry, but the reason is now that events are sporadic, not that events do not exist (`device-communication.md` section 4.3, and a dated note in `settings-device-connection-design-handoff.md` with the Figma-derived text unchanged). `device-communication.md` section 10 item 1 and `database.md` questions 3 and 8 are answered.
- Updated: `api-contracts.md` (status, 2.1, section 4 with 4.2.1 Events, the firmware retry rule, the Offline/reconnect and temperature/humidity messages, the end of 4.2, 7.4, section 10), `database.md` (status, section 1, 2.3, 2.4, 2.5, 2.11, ER sketch, questions 3 and 8), `device-communication.md` (status, decisions table, 2, 3, 3.1, 4.3, 5, 9, 10), `data-flow.md` (status, 2.1, 3, 4, 8), `architecture.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, tickets JB-004, JB-005, and JB-009, and `docs/tickets/README.md`. The "Explicitly left unresolved" line about device API route shapes near the top of this file is now superseded for events as well; the evidence and Safe PIN routes are still open.
- The rule in `docs/tickets/README.md` now includes that exception (owner, 30 Nov 2026): with explicit permission per ticket, an agent may apply that ticket's migration to the local dev and test databases only; staging and production stay with the owner.

## Ticket JB-005 on 1 Dec 2026

- Ticket JB-005 done (1 Dec 2026): `POST /api/v1/device/evidence` for the ESP32-CAM (the ESP32 Controller gets `403`), one photo per request as a raw `image/jpeg` body of at most 300 KB with the headers `X-Alarm-Reason`, `X-Capture-Id`, `X-Photo-Sequence`, and optional `X-Captured-At`, answered with `204` for a new photo and for a repeat; private storage under `EVIDENCE_DIR`; linking photos to their alarm; photos sent to Telegram with `sendPhoto`; the server-side `camera.upload_failed` check; 90-day photo retention in the existing cleanup; and `last_photo_at` and `last_photo_failed_at` in the Device Connection diagnostics. Migration `20261203000000_add_evidence_photos` adds the enums `alarm_reason` and `notification_kind`, the table `evidence_photos`, `device_events.evidence_due_at`, and `notification_deliveries.kind` and `evidence_id`.
- Owner decisions of 30 Nov 2026:
  - The server detects a failed upload: a photo alarm sets `evidence_due_at` = `received_at` + 60 s; a check every 15 s, next to the connectivity sweep, claims overdue alarms and, only if the ESP32-CAM has an active key, stores a `camera.upload_failed` server event (Warning, on the ESP32-CAM) and queues category `camera.upload_failed` ("No photo arrived from the ESP32-CAM within 60 s of the alarm."). The check looks for photos from 60 s before to 60 s after the alarm, so a photo stored at the same moment as its alarm is not missed.
  - `EVIDENCE_DIR` is required, absolute, without a default, read by the API server only; on start the API creates it with mode `0700`, checks it is writable, and removes leftover `.incoming/*.part` files. Files have mode `0600` and the key `<yyyy>/<mm>/<uuid>.jpg` (UTC `received_at`, uuid = row id), never from the client. Below 1 GB free an upload gets `503 storage_unavailable`. In containers: `/var/lib/jagabox/evidence` on a named volume mounted only into the API container, backed up with the database dump, never served by the proxy (`deployment.md` section 5).
  - The check order on the route: header schema `422`, then the device key (`401`/`429`/`403`), `415`, `413`, `400` empty, `422` `fields.photo` for a body that is not a real JPEG (markers and frame-header size), `429` for more than 60 photos an hour per camera, `503` for the disk floor. The body is read only after the key check, unlike the JSON device routes.
  - Table, enum, and column names approved; `evidence_photos.event_id` is `ON DELETE SET NULL`.
  - Linking both ways on the server clock: a photo links to the latest matching alarm from the same safe within the previous 60 s, at most 3 per alarm; a later alarm links the waiting photos. Photos are sent to Telegram even when unlinked, under the category of their reason (`door_forced` → `alarm.door_forced`, `shock` → `motion.unexpected`, `access_failed` → `access.denied`), following routing.
  - Caption `📷 SmartSafe · <label> · photo <n>` with the WIB time; a missing photo row or file fails the delivery with the new code `photo_unavailable`, not retried.
  - Retention: 90 days by `received_at`, the file first and then the row; month folders older than the retention plus a month are removed with any orphan file.
- Migration exception, as in JB-004: the owner explicitly allowed the agent to apply this ticket's migration to the local dev and test databases; `prisma migrate status`: 8 migrations, up to date on `jagabox_dev` and `jagabox_test`. Staging is not migrated (the owner applies it, after the JB-003 and JB-004 migrations).
- Checks: root lint pass; `apps/api` typecheck pass and build pass (411 modules); `apps/api` tests without `TEST_DATABASE_URL` 220 pass, 223 skip, 0 fail; with `TEST_DATABASE_URL` pointing at `jagabox_test` 434 pass, 0 fail. The session was interrupted once (laptop shutdown) and resumed from the working tree; the review after resuming fixed a header schema that stripped `Authorization`, which would have made every upload `401`.
- Open: a disk read error other than a missing file leaves a photo delivery pending, retried after its 60 s claim lease without counting an attempt, so it never ends as `failed` (`api-contracts.md` section 7.4, `CHECKLIST.md`). How the API serves photos to the apps stays open for JB-009. The owner must add `EVIDENCE_DIR` to the local `apps/api/.env` before `bun run dev:api`, and later to staging.
- Corrections: `api-contracts.md` section 9 asked to check the file "against the supplied MIME type and filename"; a raw upload has no file name, so the rule is now that the content decides, never the client's type or a name. The "Device ingestion endpoints still PROPOSAL" table in `api-contracts.md` section 4 is replaced by section 4.2.2 (sections 4.3 onward keep their numbers). `database.md` section 2.7 no longer lists an "upload state": there is no per-photo upload status, and a missing photo is a `camera.upload_failed` event. The `Delivered` definition in `database.md` section 2.10 and `api-contracts.md` section 7.3 now covers `sendPhoto`. `device-communication.md` section 10 items 1 and 4 and `database.md` question 6 (file key layout and table schema) are answered. The Camera & Evidence handoff got a dated note (`Pending uploads` and per-photo upload status have no data source); the Device Connection handoff got a dated note for the photo facts. Figma-derived text is unchanged in both.
- Fix (1 Dec 2026): the open disk-read item above is closed. A read error other than a missing file counts as one failed attempt, retried on the Telegram retry schedule and limit with `photo_unavailable`, then `failed` / `photo_unavailable`; a missing file still fails at once (`api-contracts.md` 7.3 and 7.4, `database.md` 2.10, `device-communication.md`, `CHECKLIST.md`, ticket JB-005); tests 437 pass, 0 fail with the test database.
- Tickets: JB-005 is `done`. JB-009 depends on JB-003, JB-004, JB-005, and the design revisions, so it stays `blocked` on the design revisions only. JB-008's server side needs JB-003 to JB-006 and still waits on JB-006.
- Updated: `api-contracts.md`, `database.md`, `device-communication.md`, `deployment.md`, `data-flow.md`, `architecture.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `camera-evidence-design-handoff.md`, `settings-device-connection-design-handoff.md`, tickets JB-005, JB-008, and JB-009, and `docs/tickets/README.md`. The "Explicitly left unresolved" line about device API route shapes near the top of this file is now superseded for evidence as well; only the Safe PIN routes are still open.
- Later on 1 Dec 2026: the project owner applied the JB-003, JB-004, and JB-005 migrations to staging. This supersedes the "not staging yet" wording above.

## Ticket JB-006 on 1 Dec 2026

- Ticket JB-006 done (1 Dec 2026): the API side of the Safe PIN sync. `PUT /api/v1/settings/device-connection/safe-pin` for the Master with `{ pin, confirm_pin, current_password }`, answered with `200 { safe_pin }`; `GET /api/v1/device/config` for the ESP32 Controller (the ESP32-CAM gets `403`), answered with `{ config_version, safe_pin: { algorithm, salt, hash } | null }` or `503 config_unavailable`; the heartbeat answers the safe's real `config_version` to the ESP32 Controller and always `0` to the ESP32-CAM, and stores the ESP32 Controller's `applied_config_version`; the Device Connection status gains `safe_pin` (Master only) and `diagnostics.pin_in_sync` (both roles). Migration `20261204000000_add_safe_pin` adds the enum `safe_pin_algorithm`, the table `safe_pins`, and `device_components.applied_config_version` and `config_applied_at`.
- Owner decisions of 1 Dec 2026:
  - Changing the PIN asks for the Master's password again. This closes the open question in `device-communication.md` section 4.3, `architecture.md` section 6.1, the Device Connection handoff, and ticket JB-011. The route shares the Device Key routes' password limiter (5 wrong passwords per Master per 15 minutes, a correct one refunds its attempt).
  - PIN: exactly 6 digits, each 1–4, typed twice; `confirm_pin` must also match the pattern. Check order: schema `422` (before the session), session errors and `403` for a Member, `422` `fields.confirm_pin` for a mismatch (before the password, so it never counts), `429`, `422` wrong password, `409 not_registered`.
  - Verifier: a new random 16-byte salt on every save and SHA-256(salt bytes ‖ 6 ASCII digits); test vector salt `000102…0f` with `123412` gives `b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d`. Stored only as the sealed salt and hash (secret box, purpose `safe-pin-verifier`, `NOTIFICATION_SECRET_KEY`); a key change means the Master saves the PIN again, and the ESP32 keeps its last PIN meanwhile.
  - Each save bumps the config version (1 for the first) and writes `device.safe_pin_set` with only `config_version`.
  - `config_applied_at` changes only when the reported version changes; the camera's report is ignored. Revoke of a key clears the stored applied version and time; Rotate keeps them.
  - Firmware notes for JB-008 are in `api-contracts.md` section 4.2.3: byte construction and test vector, constant-time compare, always send `applied_config_version` (`0` when none), report the version from the config response, never fall back to the firmware default PIN on `null` or `503`, never print PIN digits over Serial, flash/NVS encryption recommended.
  - Honest note recorded in the docs: 4,096 combinations, so whoever holds a verifier (the ESP32's flash, a database dump with the key, or the ESP32 Controller's Device Key) can brute-force the PIN quickly; the real controls are no plain-text storage, TLS delivery to the ESP32 Controller's key only, the RFID card first, and the alarm after 3 failures.
- Migration exception, as in JB-004 and JB-005: the owner explicitly allowed the agent to apply this ticket's migration to the local dev and test databases; `prisma migrate status`: 9 migrations, up to date on `jagabox_dev` and `jagabox_test`. Staging is **not** migrated; the owner applies it.
- Checks: root lint pass; `apps/api` typecheck pass and build pass (413 modules); `apps/api` tests without `TEST_DATABASE_URL` 244 pass, 250 skip, 0 fail; with `TEST_DATABASE_URL` pointing at `jagabox_test` 485 pass, 0 fail.
- Corrections: the heartbeat answer was described as "always `0` until JB-006" and the code had a `CONFIG_VERSION` constant; both are gone. `device-communication.md` section 4.2 "To agree" and section 4.3 "Still open" (PIN password), section 10 items 2 and 3, and `architecture.md` section 6.1 "Still to design" are now decided. `CHECKLIST.md` no longer says the PIN screen has no Figma design (the design exists since 30 Nov 2026; the web page is JB-011). The Device Connection handoff got a dated note: the mockup's `Menggunakan PIN bawaan firmware` together with `Menunggu brankas` can happen right after the first save, but the API's `pending` status does not tell a first save from a later one, so the firmware-PIN indicator while `pending` is still open for JB-011. Figma-derived text is unchanged.
- Tickets: JB-006 is `done`. JB-011 depends on JB-002, JB-003, and JB-006, all done, so it is `ready`. JB-008's server side (JB-003 to JB-006) is all done; it stays `blocked` only on JB-007.
- Updated: `api-contracts.md`, `database.md`, `device-communication.md`, `architecture.md`, `authorization.md`, `data-flow.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `docs/design/README.md`, `settings-device-connection-design-handoff.md`, tickets JB-006, JB-008, and JB-011, and `docs/tickets/README.md`. The "Explicitly left unresolved" line near the top of this file about device API route shapes and "Safe PIN password re-authentication/data format" is now fully superseded.

## Ticket JB-011 on 1 Dec 2026

- Ticket JB-011 done (1 Dec 2026): the Settings / Device Connection web page at `/settings/device-connection` (`apps/web/src/features/settings/DeviceConnectionPage.tsx` and `features/settings/device-connection/`). Settings keeps three tabs; the third is now a link. The Master sees Registered Devices, Device Components, Device Provisioning, Device Diagnostics, and Safe PIN; a Member sees the three status sections. No API or database change.
- Owner decisions of 1 Dec 2026: `Menggunakan PIN bawaan firmware` only while `safe_pin.status` is `not_set` (a neutral line while `pending`, no API change); new dialog texts in English, status and diagnostic labels in Indonesian as in the handoff; the Provisioning info box text corrected to name Create as well and to tell Rotate (Offline until re-flashed) from Revoke (`Belum terhubung`); the sidebar mini status and header chip stay static.
- Checks: `direnv exec . bun run test` 107 pass, 0 fail (36 new tests for the status mapping); root lint pass; `direnv exec . bun run build` pass. Not verified: the visual comparison with Figma frame `65:1823` at 1440, which stays open for the owner.
- Tickets: JB-011 is `done`.
- Updated: `architecture.md`, `api-contracts.md`, `authorization.md`, `device-communication.md`, `data-flow.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `docs/design/README.md`, `settings-device-connection-design-handoff.md`, ticket JB-011, and `docs/tickets/README.md`.
- Later on 1 Dec 2026: the project owner tested the Device Connection page and checked it at 1440; the visual check is done. `main` was pushed to `origin`.

## New tickets on 1 Dec 2026

- The owner applied migration `20261204000000_add_safe_pin` (JB-006) to staging. Recorded in the JB-006 Log and `CHECKLIST.md`.
- New tickets: JB-012 (real device status in the sidebar card and header chip, `ready`), JB-013 (remove the safe PIN or reset it to the firmware default, `blocked` on the device contract, decisions, and design), JB-014 (deregister the SmartSafe, `blocked` on data decisions and design), JB-015 (move `actions/checkout` off Node 20, `ready`), JB-016 (English and Indonesian in the web app, `ready`).
- Owner decisions for JB-016: web app only, the choice kept in the browser, the browser language as the default, and an EN/ID switch in the landing style in the header (an approved exception to the Figma rule for this control only).
- Updated: `docs/tickets/README.md`, `CHECKLIST.md`, ticket JB-006, and this manifest.

## Ticket JB-015 on 1 Dec 2026

- Ticket JB-015 done (1 Dec 2026): `.github/workflows/ci.yml` uses `actions/checkout@v5`, the first major on Node 24 (release v5.0.0, 11 Aug 2025). `oven-sh/setup-bun@v2` already resolves to v2.2.0, which runs on Node 24, so it is unchanged; the Bun version, jobs, and steps are unchanged.
- Checks: root lint pass. The CI run without a Node 20 annotation is checked after the owner pushes (open item in `CHECKLIST.md`).
- Updated: `ci.yml`, ticket JB-015, `docs/tickets/README.md`, `CHECKLIST.md`.

## Ticket JB-016 on 1 Dec 2026

- Ticket JB-016 done (1 Dec 2026): the web app (`apps/web`) in English and Indonesian. A typed dictionary in `apps/web/src/lib/i18n/` (`en.ts` is the key source, `id.ts` has the same keys, `useT()` in components), an EN/ID switch (`LanguageToggle`) in the header before the theme toggle, the browser language as the default (`id…` gives Indonesian, anything else English), the choice kept in `localStorage` key `smartsafe-language`, `<html lang>` and the tab title following the language, and known API error codes translated in `lib/api/localize.ts` (the server text stays as a fallback). Dates follow the language and stay WIB; readings use the language's decimal mark (`lib/formatNumber.ts`). No API, database, or dependency change; `bun.lock` is unchanged.
- Owner decisions of 1 Dec 2026: web app only; storage in the browser only; browser language as the default; the header switch is an approved exception to the Figma rule for this control. English mode translates the Device Connection status and diagnostic labels (Indonesian keeps the JB-011 texts). The web translates known API error codes. Work in two stages: stage 1 (dictionary, switch, shell, Login, Forgot password, Settings, 404, shared Pagination and Clear filters; commit `5999b68`) and stage 2 (Dashboard, Monitoring, Alerts & Events, Camera & Evidence, with their sample data).
- Stage 2 details: the wording reuses the mobile app where the meaning is the same. Dropdown filters compare fixed codes and show translated names; free-text search matches the text shown in the current language. The footer key `notifications.footer` is now `common.footerPreview`. Product and part names are unchanged.
- Checks: `direnv exec . bun run test` 147 pass, 0 fail (12 files); `direnv exec . bun run lint` pass; `direnv exec . bun run build` pass. The owner checked stage 1 in the browser in both languages. Open: the owner's browser check of the stage 2 screens in both languages (`CHECKLIST.md`).
- Known limitation: `View event log` on Camera & Evidence passes the event title in the current language as the search text, so switching language afterwards leaves a stale search until it is cleared.
- Updated: `architecture.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, ticket JB-016, and `docs/tickets/README.md`. `docs/frontend.md` is generic and was not changed.
- Later on 1 Dec 2026: the project owner checked the stage 2 screens in the browser in both languages; the open item in `CHECKLIST.md` is ticked.

## Ticket JB-012 on 1 Dec 2026

- Ticket JB-012 done (1 Dec 2026): the sidebar card and the header chip in the web app show the ESP32 Controller's Device Status from `GET /api/v1/settings/device-connection`, for both roles and without Device Key or PIN details. One shared store (`apps/web/src/features/settings/device-connection/deviceConnectionStore.ts`, `useSyncExternalStore`): the first subscriber starts a 15 s poll and the last one to unmount stops it and clears the data (sign-out); it requests only while signed in; an older answer never overwrites a newer one; a failed poll keeps the last value. The Device Connection page no longer runs its own loop and reads the same store (Register and PIN-save responses are applied at once, then a reload; key actions reload immediately). The state-to-text mapping is `shellStatus.ts`; the texts are the `shellDevice.*` keys in both languages. No API, database, or dependency change.
- Owner decisions of 1 Dec 2026 (recorded in the ticket): the status shown is the ESP32 Controller's; per-state texts for no SmartSafe, Online, Offline, and `Belum terhubung`; the chip shows the Device ID and keeps the avatar initial; one shared 15 s poll; a failed request keeps the last value.
- Deviations recorded in the ticket: the sidebar card's `Design preview only` line is removed; the loading state shows `SmartSafe` / `Memuat status…`; the Offline dot uses `--color-danger`; the Indonesian register hint reads `Daftarkan di Pengaturan > Koneksi perangkat` (matching the Indonesian menu labels), the English one `Register it in Settings > Device connection`. Opening the Device Connection page shows the shared data, which can be up to 15 s old.
- Checks: `direnv exec . bun run test` 162 pass, 0 fail (14 files; 15 new tests for the shell texts in both languages and the store behaviour); `direnv exec . bun run lint` pass; `direnv exec . bun run build` pass. Not verified: the browser check (light and dark, both languages, Master and Member, the Offline transition within about 15 s, one request every 15 s, none on Login), which stays open for the owner in `CHECKLIST.md`.
- Tickets: JB-012 is `done`.
- Updated: `architecture.md`, `device-communication.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, the Dashboard, Monitoring, Alerts & Events, Camera & Evidence, and Settings / Device Connection handoffs (dated notes; Figma-derived text unchanged), ticket JB-012, and `docs/tickets/README.md`. `docs/frontend.md` is generic and was not changed.

## Landing screenshots per theme on 2 Dec 2026

- Owner decisions: the hero preview becomes an image comparison slider (Dashboard light against dark); Features and Demo previews follow the landing theme; every screenshot is prepared in a light and a dark version. This replaces the 7 Nov 2026 rule of one light screenshot for both themes. Code first; the owner adds the screenshots later.
- New ticket JB-017 (`ready`).
- Updated: landing handoff sections 6 and 15, `CHECKLIST.md`, `docs/tickets/README.md`, and this manifest.

## Ticket JB-017 on 2 Dec 2026

- Ticket JB-017 done (2 Dec 2026): landing previews pick the screenshot for the site theme (or the only one a screen has), and the hero shows a light/dark Dashboard comparison slider once both Dashboard files are registered in `apps/landing/src/screens.ts`. With no files registered the page looks as before.
- Checks: landing `bun run test` 23 pass, 0 fail; `bun run lint` pass; landing `bun run build` pass. Not verified in a browser.
- Updated: landing handoff sections 6 and 15, `CHECKLIST.md`, `PROJECT_STRUCTURE.md`, `docs/tickets/README.md`, the JB-017 ticket, and this manifest.

## Landing screenshots on 2 Dec 2026

- The owner's 12 PNG screenshots (six screens, light and dark, about 1920 × 1080) were converted to WebP (`cwebp -q 85`) in `apps/landing/public/screens/` and registered in `apps/landing/src/screens.ts`. The PNG originals are kept outside the repository. The hero comparison slider is now active.
- Checks: landing `bun run test` 23 pass, 0 fail; `bun run lint` pass; landing `bun run build` pass. Not verified in a browser.
- Updated: `CHECKLIST.md`, `PROJECT_STRUCTURE.md`, and this manifest.

## Landing navbar on 2 Dec 2026

- Owner request: once the page scrolls, the navbar pill shrinks and grows back with a springy ease, the JagaBox name folds away behind the logo, and every link and button stays. It stays full size while the mobile menu is open; reduced motion turns the transition off.
- Checks: landing `bun run test` 23 pass; `bun run lint` pass; landing `bun run build` pass. Not verified in a browser.
- The tablet and phone dropdown menu now opens with a fade and a springy scale from the top right, its links appearing one after another, and fades out when closed (same day).
- Updated: landing handoff section 5, `CHECKLIST.md`, and this manifest.

## Mobile on 2 Dec 2026

- The mobile app (`apps/mobile`) shows the real device status from `GET /api/v1/settings/device-connection` on Dashboard, Monitoring, and Camera & Evidence, polled every 15 s on the open tab only. A failed request shows Unknown; the web keeps the last value instead.
- New for the Master, with the web's rules and texts and without a mobile Figma frame (requested by the mobile developer): Settings > Device connection (register the SmartSafe, create, rotate, and revoke Device Keys, set the safe PIN) and, in Settings > Notifications, Telegram setup, test messages, and routing. This replaces the 25 Nov note that these stay on the web. A Member sees the device status and the delivery history only.
- Unchanged: the API, the web, and `bun.lock`. Sensor values, events, and evidence stay sample data until JB-009, and the app does not open the safe.
- Open: the check on a real phone as Master and Member (`CHECKLIST.md`).
- Updated: `architecture.md`, `README.md`, `PROJECT_STRUCTURE.md`, `apps/mobile/README.md`, and `CHECKLIST.md`, which now also lists the mobile Alerts & Events, Camera & Evidence, splash, and password recovery screens of 1 Dec 2026.

## Deploy resumed on 2 Dec 2026 (JB-010)

- Owner decisions: API and web images on GHCR, `linux/amd64` only; the boards connect to the public production deploy while staging stays Tailscale only; migrations as a one-off container run; generic deploy files under `deploy/`; backups decided later, before real data.
- TLS note: with a CDN or tunnel terminating TLS, the boards see the CDN's chain; the firmware must trust the CDN's possible root CAs, and device paths need a WAF/bot-challenge skip rule.
- JB-010 changed from `postponed` to `ready` and its scope is filled in.
- Updated: `deployment.md` (status, section 3), `device-communication.md` section 2, `CHECKLIST.md`, the tickets index, ticket JB-010, and this manifest.

## Ticket JB-010 on 2 Dec 2026

- Repository part done: API and web images (`apps/api/Containerfile`, `apps/web/Containerfile`), the GHCR workflow `.github/workflows/images.yml` (`v*` tags and manual runs, `linux/amd64`), and generic deploy files in `deploy/` (Compose with PostgreSQL, Quadlet units, `env.example`, the role init script, and the runbook with Traefik and CDN/tunnel sections). No owner hostname, IP, user, port, or token.
- Checks: both images built with Podman; a local podman-compose smoke test passed (migration, health, SPA fallback, Master, sign-in with a `Secure` cookie, device route `401` without a key, `413` above 1 MB). Not verified: the GitHub workflow, Docker Compose, Quadlet under systemd, and the VPS.
- Ticket JB-010 is `in-progress`: the owner runs the workflow and deploys production on the VPS.
- Updated: `deployment.md`, `architecture.md`, `device-communication.md`, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, `docs/tickets/README.md`, the JB-010 ticket, and this manifest.

## Production deploy checkpoint on 3 Dec 2026 (JB-010)

- `JB-010-ghcr-deploy.md` Log, `tickets/README.md`, `deployment.md` status, `CHECKLIST.md`: production is online (Quadlet, 9 migrations, Master login and `/health` checked from outside). Open: device `whoami` through the CDN, the root CA for JB-008, backups, Docker Compose untested. Owner-specific values stay out of the repository.

## TLS decisions for the boards on 3 Dec 2026 (JB-008)

- `device-communication.md` section 2: the esp32 core 3.3.12 or later, `useBuiltinCACertBundle()` with the Mozilla FULL bundle, TLS 1.2 or later with hostname verification, no `setInsecure()` and no pinning, and OTA for updates. Partitions, the ESP32-CAM's RAM, and the CDN's minimum TLS version are still open.
- New `firmware/TLS.md`: the hardware team's guide, with the connection pattern, the must-succeed and must-fail tests, and the measurements to report. Linked from `firmware/README.md`.
- `JB-008` ticket: scope item 6 updated, items 11 to 13 added (OTA, partitions, TLS tests), acceptance criteria and Log. The status stays blocked.
- `CHECKLIST.md`: the root CA item stays open, and two pending items were added (the CDN minimum TLS check, and the board tests and measurements).

## Landing navbar performance on 3 Dec 2026

- Owner requests: the navbar pill lagged on phones, both its shrink/grow and the dropdown menu; the pill must only get shorter and longer horizontally, its height must not change (confirmed by the owner on 3 Dec 2026); scrolling must close an open menu.
- Causes found: the pill animated `width`, `min-height`, `padding`, and `gap`, and the brand name `max-width`, so the whole navbar was laid out again on every frame for 0.6 s; the sticky pill had `backdrop-filter: blur(10px)`, redrawn on every scroll frame; opening the menu on a scrolled page also ran that width animation at the same time. The font came from Google Fonts: a render-blocking stylesheet from a second server and the font file from a third.
- Now: the compact pill uses transforms and opacity only (two sliding halves over one scaled shadow, geometry measured once per layout change in `apps/landing/src/navbar.ts`, never narrower than its controls in EN or ID), an opaque surface without blur, and a scroll of more than 8 px closes the menu, returning focus to the menu button if it was inside the menu. Inter is self-hosted (`apps/landing/public/fonts/`, OFL licence included) and preloaded; `vercel.json` caches `/assets/*` and the font for a year.
- Checks: landing `bun run test` 30 pass; `bun run lint` pass; landing `bun run build` pass. Headless Chromium at 1440, 768, and 390, EN/ID and light/dark: height unchanged, no horizontal overflow, compact widths 816/408/288 px, the menu closes on scroll. Not checked on a real phone.
- Logo (same day, owner request): the landing now uses the owner's new logo, the JB mark without the `JagaBox` wordmark under it, in plum `#51475F` and dark grey `#332C2B`, prepared by the owner: `logo.svg` about 173 KB and `logo-with-bg.svg` about 74 KB, instead of about 330 KB each. The dark-theme version has a round lavender background (`#E6DFF0`). The `JagaBox` text next to the logo stays (owner's answer). `apps/web` keeps its logo.
- Updated: landing handoff sections 3, 5, and 17, `CHECKLIST.md`, `PROJECT_STRUCTURE.md`, and this manifest.

## JB-009 design decisions on 3 Dec 2026

- The owner, who is also the designer, settled the JB-009 design questions without revising Figma: lock state replaces the Movement card and row, the agent designs Stale and Offline, Alerts & Events and Camera & Evidence follow the system rules, `Pending uploads` becomes Upload failures (24 h), the storage key is hidden, alerts are an event filter, and a Master delete has a confirmation and an audit log entry.
- Photo files are served through an authorized proxy route (no signed URLs).
- JB-009 is now `ready`. No code changed.
- Updated: the JB-009 ticket, `docs/tickets/README.md`, the dashboard, monitoring, alerts-events, and camera-evidence handoffs (new dated note), `api-contracts.md`, `architecture.md`, `database.md`, `data-flow.md`, `CHECKLIST.md`, and this manifest.

## Tickets JB-009 split and JB-018 on 3 Dec 2026

- JB-009 split into JB-018 (API) and JB-019 to JB-022 (web and mobile screens). API details settled with the owner: 24-hour trend in 5-minute buckets, reference-ID search only, range presets 24 h / 7 d / 30 d / 90 d.
- JB-018 done: `/api/v1/smartsafe/*` read routes, the photo file route, and the Master-only delete (`api-contracts.md` section 3 rewritten from the proposal). No migration.
- Checks: root lint pass; API typecheck and build pass; API tests with the local test database 498 pass, 0 fail.
- Updated: `api-contracts.md`, `authorization.md`, `database.md`, `data-flow.md`, `CHECKLIST.md`, the tickets index, JB-009, JB-018 to JB-022, and this manifest.

## Tickets JB-019 to JB-021 on 3 Dec 2026

- The web Dashboard, Monitoring, Alerts & Events, and Camera & Evidence pages use the JB-018 routes instead of sample data. Decisions as in JB-009.
- Checks: root lint pass; web typecheck, 140 tests, and build pass; headless Chromium smoke test against the local test database. Not yet checked by the owner.
- Updated: the four screen handoffs (dated note), `CHECKLIST.md`, the tickets index, JB-009, JB-019 to JB-021, and this manifest.

## Ticket JB-022 on 3 Dec 2026

- The mobile Dashboard, Monitoring, Alerts & Events, and Camera & Evidence tabs use the JB-018 routes instead of sample data. Decisions as in JB-009, plus for mobile: no counts on chips and filter options, and a "Load more" button (20 per load).
- JB-009 is done (JB-018 to JB-022).
- Checks: mobile lint pass; mobile typecheck pass except one error already on `main` (stale local route types). Not run on a phone.
- Updated: README, `apps/mobile/README.md`, `PROJECT_STRUCTURE.md`, `architecture.md`, `CHECKLIST.md`, the tickets index, JB-009, JB-022, and this manifest.

## Notifications copy and security review on 3 Dec 2026

- `settings-notifications`: the design revision is closed without a Figma change (dated note in the handoff). The trigger-rule texts on web and mobile now name the server rules: temperature and humidity, heartbeat, and the photo check.
- Security review: `docs/system-design/security-review.md` (new). The web container adds HSTS and `Permissions-Policy`, and `deploy/README.md` section 5 notes the headers. Open items: dependency advisories (need a lockfile update), a CSP after Inter is self-hosted, and the Cloudflare checks.
- Updated: the settings-notifications handoff, both web and mobile dictionaries, the nginx template, `deploy/README.md`, `CHECKLIST.md`, and this manifest.

## Ticket JB-013 on 3 Dec 2026

- Reset of the Safe PIN to the firmware PIN: `POST …/safe-pin/reset` (Master, password, audit `device.safe_pin_reset`). The device config gains `pin_mode` (`custom` or `firmware_default`), and the status gains `mode`. Migration `20261205000000_add_safe_pin_reset`, applied by the agent to the local dev and test databases.
- Web: a reset button and dialog in the Safe PIN section, and status texts for a reset.
- Checks: API tests 500 pass; web tests 141 pass; lint, typecheck, and build pass.
- Updated: `api-contracts.md` (sections 4.2.3 and 8.4), `database.md` (section 2.12, the migration status, the audit table), `device-communication.md` (section 4.2), the Device Connection handoff, JB-008, JB-013, the tickets index, `CHECKLIST.md`, and this manifest.

## Ticket JB-014 on 3 Dec 2026

- Deregister the SmartSafe: `POST …/smart-safe/deregister` (Master, password and Device ID, audit `device.smartsafe_deregistered`, no Telegram). Every Device Key is revoked; the SmartSafe row, its boards, the Safe PIN row, and all telemetry, events, and photos stay as history. Register then gives the next number and no web PIN. Migration `20261206000000_add_smart_safe_deregister` (`smart_safes.deregistered_at`, partial unique index `smart_safes_active_row_key`), applied by the agent to the local dev and test databases.
- Live values and diagnostics follow only the registered SmartSafe; history routes are unchanged.
- Web: a Deregister button and dialog in Registered Devices; the dashboard's not-registered banner wraps properly at phone width.
- Checks: API tests 506 pass; web tests 141 pass; lint, typecheck, build, and a headless browser check pass.
- Updated: `api-contracts.md` (section 8, new 8.5), `database.md` (section 2.3 and the audit table), `device-communication.md` (section 4.3 and the open items), `authorization.md`, the Device Connection handoff, JB-014, the tickets index, `CHECKLIST.md`, and this manifest.
- New guide `docs/guides/smartsafe-deregister.md`: what deregistering does, when to use it instead of Revoke or Rotate, and that a second safe needs a separate installation (one SmartSafe per installation, decided 3 Dec 2026). Linked from `README.md`, `PROJECT_STRUCTURE.md`, `device-communication.md`, and the Device Connection handoff.

## Device ID label and web CSP on 3 Dec 2026

- JB-014 follow-up: event and evidence views gain `smart_safe: { device_id, deregistered }` (`api-contracts.md` section 3). The web (Alerts, Dashboard, Camera) and the mobile app (Alerts, Camera) label only rows of a deregistered SmartSafe.
- Web CSP: Inter self-hosted in `apps/web/public/fonts` (OFL), the theme script moved to `public/theme-init.js`, and a same-origin Content-Security-Policy in the web container's nginx template.
- Checks: API tests 506 pass; web tests 141 pass; root lint, web build, and mobile lint pass; the CSP checked in a local nginx with headless Chromium on every page.
- Updated: `api-contracts.md` (section 3), `security-review.md`, `deploy/README.md` (section 5), the deregister guide, JB-014, `CHECKLIST.md`, and this manifest.

## ESP32-CAM firmware on 3 Dec 2026

- The hardware team's ESP32-CAM sketch (`firmware/esp32-cam/`) and the `CAPTURE:<reason>` change in `firmware/esp32/esp32.ino` were taken from branch `feat/hardware-firmware` onto current `main`, firmware folder only. That branch's Camera & Evidence API, web, and mobile changes were left out because `main` already has them (JB-018, JB-021, JB-022).
- Found by reading: the camera's routes, headers, and heartbeat body match the contract; its TLS does not follow `firmware/TLS.md` yet (open in JB-008, noted in `firmware/README.md`).
- Updated: `firmware/README.md` (camera, flashing, TLS note), JB-007, JB-008, `README.md`, `PROJECT_STRUCTURE.md`, `CHECKLIST.md`, and this manifest.

## Vercel ignored build step on 3 Dec 2026

- The production deploys of `6d4c1c0` failed in both Vercel projects with `fatal: bad object` in the Ignored Build Step: Vercel's shallow clone did not hold the last successful deployment's commit, so `git diff` exited 128, which Vercel treats as a failure.
- `apps/landing/vercel.json` now runs `scripts/vercel-ignore.sh`: it fetches that commit if missing, skips only when nothing under `apps/landing/` changed, and builds otherwise (exit 1), never exiting with another code. Tested in a shallow clone: unchanged → skip, changed → build, unknown commit → build, no previous commit → build.
- Updated: `README.md` (landing deploy) and this manifest.

## JB-010 closed on 7 Dec 2026

- `JB-010` done: the hardware team has the TLS guide, the API URL, and the Device Keys; the ESP32-CAM connected to production. `JB-008` Log notes what is tested and what is not. `CHECKLIST.md`: handover ticked, camera TLS fix added as an open item.
