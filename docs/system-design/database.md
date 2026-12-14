# Database

The PostgreSQL schema of the JagaBox API, accessed through Prisma. The schema is `apps/api/prisma/schema.prisma`, and the migrations in `apps/api/prisma/migrations/` are applied in order with `bun run db:migrate:deploy`. Section 1 covers roles and environments, and section 2 describes each table. Retention: telemetry 90 days (section 2.4), events 365 days (section 2.5), evidence photos 90 days (section 2.7).

Use [`architecture.md`](./architecture.md) for system boundaries and [`data-flow.md`](./data-flow.md) for lifecycle context. API operations live in [`api-contracts.md`](./api-contracts.md).

## 1. Persistence rules

### Storage and accounts

- Database engine: PostgreSQL, self-hosted next to the API. Its port is not exposed to the public internet.
- ORM and migrations: Prisma (`prisma migrate`), located in `apps/api/`.
- Local development uses a separate PostgreSQL 18 database installed on the developer's machine. Development and tests never connect to production data.
- Account authentication uses server-side sessions shared by Web and Mobile clients.
- Web carries the session in an HttpOnly cookie; Expo (React Native) carries an opaque session token as a Bearer token.
- The server stores a hash of each opaque session token, not the raw token.
- Exactly one Master account exists per SmartSafe installation/workspace.
- Master creates Member accounts with temporary passwords; Member must change the temporary password on first login.
- Member permissions are read-only.
- Member removal is soft-delete/deactivation; preserve required history/audit relationships.
- The sole Master cannot be removed by account-management operations.
- The first Master is created by a one-time protected CLI command.
- Email is unique among active accounts; a deactivated account's email can be used again.
- Temporary passwords expire 24 hours after creation.
- Sessions last 7 days, or 30 days with Remember me, with no idle timeout. Multiple concurrent sessions are allowed.

### Product data

- Bun + Elysia is the API and owns server-side validation and authorization.
- One installation serves one SmartSafe.
- The system needs account/profile data, current and historical sensor readings, events/alerts, evidence metadata, notification destinations/routing, and device connection state.
- Alarm rules are fixed for dashboard users; the dashboard must not persist user-configurable thresholds.
- Evidence images are stored outside the database, in a private directory or volume under `EVIDENCE_DIR`, with their metadata in `evidence_photos` (section 2.7). The apps get them only through an authorized API route.

### 1.1 Database roles

Every environment uses three PostgreSQL roles, so the running API can never change the schema:

| Role (development name) | Login | Purpose | Used through |
|---|---|---|---|
| `jagabox_dev_owner` | No | Owns the database and every table, type, and sequence | Nobody logs in as this role |
| `jagabox_dev_migrate` | Yes, `NOINHERIT` | Member of the owner role with `INHERIT FALSE, SET TRUE`. A per-database setting switches it to the owner role on connect, so objects that migrations create belong to the owner | `MIGRATION_DATABASE_URL`, read only by the Prisma CLI (`apps/api/prisma.config.ts`) |
| `jagabox_dev_app` | Yes | `USAGE` on schema `public`; `SELECT, INSERT, UPDATE, DELETE` on tables; `USAGE, SELECT, UPDATE` on sequences; no `CREATE`. Default privileges grant this on objects the owner creates later | `DATABASE_URL`, read by the API and `master:create` |

Never put the migration credential in `DATABASE_URL`. The application role needs no DDL privilege, and the migrations never grant one. The sequence privileges matter for `smart_safes.number` (section 2.3): Register takes the next value as the application role, which the default privileges allow.

### 1.2 Environments

| Environment | Where | Database | Migration command |
|---|---|---|---|
| Development | Each developer's PostgreSQL 18 | `jagabox_dev`, plus the empty `jagabox_dev_shadow` | `bun run db:migrate:dev` to create migrations; `bun run db:migrate:deploy` to apply them |
| Tests | Each developer's PostgreSQL, and a throwaway database in CI | A name ending in `_test`, such as `jagabox_test`. Its rows are deleted on every run | `bun run db:migrate:deploy` |
| Server (staging or production) | PostgreSQL container next to the API ([`deployment.md`](./deployment.md)) | One database per environment, with its own owner, migration, and application roles | `bun run db:migrate:deploy` only |

Each environment has its own roles and passwords. Server credentials live only on the machines that need them, never in the repository.

### 1.3 Local development setup

1. Open `psql` as a PostgreSQL superuser, for example `psql -U postgres -h localhost`, and run:

   ```sql
   CREATE ROLE jagabox_dev_owner NOLOGIN;
   CREATE ROLE jagabox_dev_migrate LOGIN NOINHERIT;
   CREATE ROLE jagabox_dev_app LOGIN;
   GRANT jagabox_dev_owner TO jagabox_dev_migrate WITH INHERIT FALSE, SET TRUE;

   -- \password asks for the password without writing it to the command history.
   \password jagabox_dev_migrate
   \password jagabox_dev_app

   CREATE DATABASE jagabox_dev OWNER jagabox_dev_owner;
   CREATE DATABASE jagabox_dev_shadow OWNER jagabox_dev_owner;
   ALTER ROLE jagabox_dev_migrate IN DATABASE jagabox_dev SET role = 'jagabox_dev_owner';
   ALTER ROLE jagabox_dev_migrate IN DATABASE jagabox_dev_shadow SET role = 'jagabox_dev_owner';

   \connect jagabox_dev
   GRANT USAGE ON SCHEMA public TO jagabox_dev_app;
   ALTER DEFAULT PRIVILEGES FOR ROLE jagabox_dev_owner IN SCHEMA public
     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO jagabox_dev_app;
   ALTER DEFAULT PRIVILEGES FOR ROLE jagabox_dev_owner IN SCHEMA public
     GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO jagabox_dev_app;
   ```

   The shadow database needs no grants, because only the migration role uses it. `WITH INHERIT FALSE, SET TRUE` needs PostgreSQL 16 or later.

2. Copy `apps/api/.env.example` to `apps/api/.env` and replace each `change-me` with the matching password. Percent-encode special characters, for example `@` as `%40` and `$` as `%24`. Bun cuts a raw `$` out of `.env` values.

3. From `apps/api/`:

   ```sh
   bun run db:generate        # generate the Prisma client
   bun run db:migrate:deploy  # create the tables as the owner role
   bun run master:create --name "Full Name" --email you@example.com
   bun run dev                # the API connects as jagabox_dev_app
   ```

4. Optional check, in `psql` connected to `jagabox_dev`. Expect `owner | false`:

   ```sql
   SELECT (SELECT tableowner FROM pg_tables WHERE tablename = 'users') = 'jagabox_dev_owner' AS owner,
          has_schema_privilege('jagabox_dev_app', 'public', 'CREATE') AS app_can_create;
   ```

For the API tests, create `jagabox_test` the same way as `jagabox_dev`: `CREATE DATABASE jagabox_test OWNER jagabox_dev_owner`, the same `ALTER ROLE ... IN DATABASE jagabox_test` setting, and the same grants after `\connect jagabox_test`. Then follow the test commands in the root `README.md`.

## 2. Conceptual entity model

The names below are conceptual labels. They are not mandatory SQL table names. Combine/split entities only after reviewing data volume, transaction boundaries, access patterns, and the chosen database.

### 2.1 `UserAccount` / PostgreSQL `users`

Purpose: application identity and authorization data.

A deactivated account keeps its row, and the scheduled cleanup never touches `users`. Reusing its email creates a new row with a new ID.

Fields:

- `id` — UUID primary key.
- `name` — display/full name.
- `email` — sign-in/recovery address, normalized by trimming and lowercasing, enforced by a check constraint. Unique where `deleted_at` is null.
- `password_hash` — Argon2id password hash; never expose it to clients.
- `role` — constrained values `master` or `member`.
- `is_active` — whether the account can authenticate.
- `must_change_password` — true for a newly provisioned Member until the temporary password is replaced.
- `temp_password_expires_at` — nullable timestamp, 24 hours after creation; cleared when the temporary password is replaced.
- `email_verified_at` — nullable timestamp, unused until email verification is adopted.
- `created_by_user_id` — nullable self-reference; Member creator is the Master.
- `created_at`, `updated_at`, `deleted_at` — soft-delete timestamp; deactivated accounts must not authenticate.

Rules:

- Exactly one Master account per SmartSafe installation/workspace.
- Do not expose public Master registration. The first Master is created by a one-time protected CLI command.
- Master creates Member accounts with temporary passwords. Member must change the password at first login before normal use.
- Member is read-only and cannot manage accounts or change roles/permissions.
- Member removal sets inactive/deleted state; it does not hard-delete account history.
- The Master cannot be deactivated/deleted through Member-management operations.
- Enforce role and target constraints in backend services and database constraints where practical. Never trust role or creator IDs supplied by the client.
- Enforce active-email uniqueness and the single active Master with partial unique indexes. If the Prisma schema cannot express them, add them as SQL inside the Prisma migration.

### 2.1.1 `Session` / PostgreSQL `sessions`

Purpose: server-side session authority shared by Web and Mobile clients.

The API removes a session 30 days after it expires or is revoked, at startup and every 6 hours (`apps/api/src/services/cleanup.ts`). Until then the row can no longer be used.

Fields:

- `id` — UUID primary key.
- `user_id` — foreign key to `users.id`.
- `token_hash` — hash of a cryptographically random opaque token; never store the raw token.
- `client_type` — constrained values such as `web`, `android`, `ios`.
- `device_name` — optional user-facing client/device label, not set by the API yet; do not treat it as trusted identity proof.
- `created_at`, `last_activity_at`, `expires_at`.
- `revoked_at` — nullable timestamp.

Rules:

- Web receives the opaque session token through an HttpOnly cookie over HTTPS.
- Mobile receives the opaque session token in the login response and sends it using `Authorization: Bearer`.
- Both resolve to the same user/session validation logic.
- Validate account active state, expiry, and revocation on every protected request.
- Logout revokes the current session server-side.
- `expires_at` is 7 days after login, or 30 days with Remember me. The mobile app always asks for 30 days. There is no idle timeout, and `last_activity_at` is informational.
- A password change revokes all other sessions of that user. The current session stays active.
- Session tokens are not rotated.
- Never log raw tokens or include them in URLs.

### 2.1.2 `AccountAuditLog` / PostgreSQL `account_audit_logs`

Purpose: retain a safe audit trail for security-sensitive account actions. Migration `20261105000000_add_account_audit_log`.

Fields:

- `id` — UUID primary key.
- `actor_user_id` — user who acted. Null when no signed-in user acted: the create-master command, or a password reset through email recovery.
- `target_user_id` — affected account. Required.
- `action` — stable action code, listed below.
- `metadata` — optional JSONB with only the keys below.
- `created_at`.

Both user columns reference `users.id` with `ON DELETE RESTRICT`, which fits the soft-delete rule: users are never hard-deleted.

Actions written by the API (`apps/api/src/lib/audit.ts`):

| Action | Written by | Actor | Metadata |
|---|---|---|---|
| `master.created` | `master:create` command | none | none |
| `member.created` | `POST /api/v1/accounts` | Master | none |
| `member.deactivated` | `DELETE /api/v1/accounts/{id}` | Master | `revoked_sessions` |
| `profile.updated` | `PATCH /api/v1/profile` | the user | `fields`, such as `["name"]`, never the values |
| `password.changed` | `POST /api/v1/profile/change-password` | the user | `temporary_password`, `revoked_sessions` |
| `password.reset` | `POST /api/v1/auth/password-recovery/reset` | none | `revoked_sessions` |
| `notifications.telegram_saved` | `PUT /api/v1/settings/notifications/destinations/telegram` | Master (also the target) | `notification_fields`, such as `["bot_token", "enabled"]`, never the values |
| `notifications.test_sent` | `POST /api/v1/settings/notifications/destinations/telegram/test` | Master (also the target) | `delivery_status` |
| `notifications.routing_updated` | `PUT /api/v1/settings/notifications/routing` | Master (also the target) | `categories` that changed |
| `device.registered` | `POST /api/v1/settings/device-connection/smart-safe` | Master (also the target) | `device_id`, such as `JB-SAFE-0001` |
| `device.key_created` | `POST /api/v1/settings/device-connection/components/{kind}/key` | Master (also the target) | `component`: `esp32` or `esp32_cam` |
| `device.key_rotated` | `POST …/components/{kind}/key/rotate` | Master (also the target) | `component` |
| `device.key_revoked` | `POST …/components/{kind}/key/revoke` | Master (also the target) | `component` |
| `device.safe_pin_set` | `PUT /api/v1/settings/device-connection/safe-pin` | Master (also the target) | `config_version`, the version the save produced; never the PIN, its salt, or its hash |
| `device.safe_pin_reset` | `POST /api/v1/settings/device-connection/safe-pin/reset` | Master (also the target) | `config_version`, the version the reset produced |
| `device.smartsafe_deregistered` | `POST /api/v1/settings/device-connection/smart-safe/deregister` | Master (also the target) | `device_id` of the deregistered SmartSafe |
| `evidence.deleted` | `DELETE /api/v1/smartsafe/evidence/{id}` | Master (also the target) | `evidence_id` and `reason`; never the storage key |

Rules:

- Each entry is written in the same transaction as the change it records. A refused or failed change writes nothing.
- Rows are only inserted, never updated or deleted by the API. The application role still has `UPDATE` and `DELETE` through the default privileges in section 1.3; removing them is a possible hardening step.
- The metadata type in code allows only the keys above, so passwords, raw session tokens, cookie values, recovery codes, temporary passwords, emails, provider secrets, Device Keys or their hashes, and the safe PIN or its salt and hash cannot be stored.
- Sign-in, sign-out, and failed sign-in attempts are not recorded. A failed attempt with an unknown email would have no account to point to.
- Retention: kept with no scheduled cleanup, like deactivated accounts.
- Access: no API route or screen reads the log. Read it with SQL on the server.

### 2.2 `PasswordRecoveryChallenge`

Purpose: support one-time password recovery verification.

Fields:

- `id`, `user_id` reference.
- `code_hash` — Argon2id hash of the code.
- `attempt_count`, `expires_at`, `verified_at`, `used_at`, `created_at`.
- `grant_hash` (unique) and `grant_expires_at` — SHA-256 digest of the one-time recovery grant, set after the code is verified.

The code lasts 10 minutes, allows 5 attempts, and has a 60-second resend cooldown. Requests are limited to 5 per hour, per email and per IP. This limit also covers unregistered emails, so it lives in the API process rather than this table. The grant lasts 10 minutes. A new code sets `used_at` on earlier challenges, a normal password change sets it on every open challenge of that user, and a successful reset sets it on the challenge and revokes all sessions of that user. Challenges are deleted one day after creation by the same cleanup as sessions. Do not assume a verified code alone means the password is changed.

### 2.3 Device registry / PostgreSQL `smart_safes`, `device_components`, `device_keys`

Purpose: identity and registration of the SmartSafe, its two boards, and their Device Keys (`device-communication.md` sections 4 and 4.3). Migration `20261130000000_add_device_registry` creates the tables. The `connectivity` column and the heartbeat checks below come from migration `20261201000000_add_heartbeat_and_telemetry`, the two alert columns from `20261202000000_add_device_events`, and the two Safe PIN columns from `20261204000000_add_safe_pin`.

Enum `device_component_kind`: `esp32` (ESP32 Controller) and `esp32_cam` (ESP32-CAM).

Enum `device_connectivity`: `not_connected`, `online`, `offline`.

`smart_safes` — the one SmartSafe:

- `id` — UUID primary key.
- `number` — `SERIAL`, unique, with a check `number BETWEEN 1 AND 9999`. The API shows it as the Device ID `JB-SAFE-` + the number padded to 4 digits, such as `JB-SAFE-0001`; the formatted ID is not stored.
- `name` — text, default and always `SmartSafe`. No route changes it.
- `created_at` (shown as the registration time), `updated_at`.
- `deregistered_at` — nullable timestamptz (migration `20261206000000_add_smart_safe_deregister`): set by a deregister. The row, its components, keys, Safe PIN, and history stay.
- A partial unique index on a constant (`smart_safes_active_row_key ON smart_safes ((true)) WHERE deregistered_at IS NULL`) allows only one registered SmartSafe. It replaced the earlier `smart_safes_single_row_key`.

`device_components` — one permanent row per board, created with the SmartSafe:

- `id` — UUID primary key; returned as `id` by `GET /api/v1/device/whoami`.
- `smart_safe_id` — `smart_safes.id`, `ON DELETE RESTRICT`.
- `kind` — `device_component_kind`; unique together with `smart_safe_id`.
- `last_seen_at`, `firmware_version`, `rssi_dbm` — nullable, set by every heartbeat (`api-contracts.md` section 4.1): `last_seen_at` is the server time. Checks: `rssi_dbm BETWEEN -127 AND 0` and `char_length(firmware_version) BETWEEN 1 AND 32`. Only the latest values are kept; there is no heartbeat history. They survive key changes, so heartbeat data is kept when a key is rotated or revoked.
- `connectivity` — `device_connectivity`, `NOT NULL DEFAULT 'not_connected'`: the last transition the server recorded. A heartbeat sets `online`; the Offline sweep sets `offline`; Revoke resets it to `not_connected`; Rotate leaves it. It decides which `device.connectivity` messages are sent (`device-communication.md` section 5) and when a board reads as `Belum terhubung`.
- `temperature_alerted_at`, `humidity_alerted_at` — nullable timestamptz, used on the ESP32 Controller row: the server time when the temperature or humidity notification fired, cleared by a reading below the re-arm value. While set, the limit does not fire again (`api-contracts.md` section 4, "Temperature and humidity messages").
- `applied_config_version` — nullable integer, with a check `applied_config_version BETWEEN 0 AND 2147483647`, used on the ESP32 Controller row only: the Safe PIN config version the board reported in its last heartbeat that carried `applied_config_version` (`0` when it holds no PIN data). The ESP32-CAM's report is ignored, so its value stays `null`.
- `config_applied_at` — nullable timestamptz: the server time the current `applied_config_version` was first reported. It changes only when the reported value changes, so it is the time the safe applied that version. Revoke clears both columns, so the next board must report its version again before the PIN reads as applied; Rotate keeps them (`api-contracts.md` sections 4.1 and 8.1).
- `created_at`.

`device_keys` — the Device Key history:

- `id` — UUID primary key.
- `component_id` — `device_components.id`, `ON DELETE RESTRICT`, indexed.
- `token_hash` — unique SHA-256 hex digest of the `jbx_dev_…` token. The raw token is never stored; it is returned once by Create or Rotate.
- `created_at`, `revoked_at` — a key is active while `revoked_at` is null. Rotate and Revoke set `revoked_at`; rows are never deleted.
- A partial unique index `device_keys_active_component_key ON device_keys (component_id) WHERE revoked_at IS NULL` allows at most one active key per board. Replacing a board is revoke, then create.

The single-row index, the number check, and the partial unique index cannot be expressed in `schema.prisma`, so they are hand-written SQL at the end of the migration, like the partial indexes in `create_accounts`.

Rules (`apps/api/src/services/device-registry.ts`):

- Register creates the SmartSafe and both component rows in one transaction. The number comes from the sequence; a Register that loses a race against the single-row index may still consume a number, so numbers can have gaps.
- The SmartSafe is Active while the ESP32 Controller has an active key; Last Sync is the ESP32 Controller's `last_seen_at`.
- A component is `Belum terhubung` (not connected) without an active key, while `connectivity` is `not_connected`, or without a heartbeat; otherwise it is Online when `last_seen_at` is at most 90 s old and Offline after that. Online/Offline in the status read follow `last_seen_at` directly, so they do not wait for the sweep.
- The Offline sweep (`apps/api/src/services/device-telemetry.ts`, every 15 s, not in the first 90 s after the API starts) changes `online` to `offline` for a board with an active key and `last_seen_at` older than 90 s. A heartbeat changes `offline` back to `online`. Each change is a conditional update with a `device.offline` or `device.online` row in `device_events` (section 2.5) and its `device.connectivity` message written in the same transaction, so every transition is recorded and notified once.
- The device guard looks up `token_hash` among active keys on every request, so a revoked key is refused at once.
- Deregister: sets `deregistered_at`, revokes every active key of both boards, and sets their `connectivity` to `not_connected`, in one transaction. No row is deleted, so the `ON DELETE RESTRICT` keys stay satisfied. The "one SmartSafe" lookups (status, Register, Device Keys, Safe PIN, and the dashboard's live reading) read only the row with `deregistered_at` null, and the device guard accepts only keys of that SmartSafe. The next Register creates a new row with the next number and new board rows, with no `safe_pins` row, so the safe goes back to its firmware PIN. Telemetry, events, and photos of the old boards stay as history (`api-contracts.md` section 8.5).

### 2.4 `TelemetryReading` / PostgreSQL `telemetry_readings`

Purpose: one row per telemetry message from the ESP32 Controller (every 60 s, `api-contracts.md` section 4.2). Migration `20261201000000_add_heartbeat_and_telemetry`.

Enums: `door_state` (`open`, `closed`) and `lock_state` (`locked`, `unlocked`).

- `id` — UUID primary key.
- `component_id` — `device_components.id`, `ON DELETE RESTRICT`. Only the ESP32 Controller can send telemetry.
- `occurred_at` — nullable timestamptz: the device time after NTP sync. Null when the board sent none because its clock was not synced. The API refuses a value more than 5 min ahead of the server or before 2026-01-01.
- `received_at` — timestamptz, not null, the server time when the reading arrived.
- `temperature_c` — nullable double, check `BETWEEN -40 AND 125` (SHT31 range). Null when the SHT31 gave no valid reading.
- `humidity_pct` — nullable double, check `BETWEEN 0 AND 100`. Null when the SHT31 gave no valid reading.
- `door_state` — `door_state`, not null (reed switch).
- `lock_state` — `lock_state`, not null (software lock state).
- Indexes: `(component_id, received_at DESC)` for the latest reading of a board, and `(received_at)` for the cleanup.

The two range checks, like the two `device_components` checks in section 2.3, cannot be expressed in `schema.prisma` and are hand-written SQL at the end of the migration.

Rules:

- Retention: rows are deleted 90 days after `received_at` by the cleanup that runs when the API starts and every 6 hours, like finished notification deliveries.
- Every 60 s reading is kept in full for those 90 days; there is no downsampling. Telemetry has no idempotency key, so a retried message is stored twice.
- The Device Diagnostics facts in the Device Connection status (`api-contracts.md` section 8.1) come from the latest row: its `received_at`, whether both SHT31 values are present, and whether `occurred_at` is set. Sensor values are not shown there.
- Units and status vocabulary must match the firmware: degrees Celsius, percent relative humidity, and the two enums above. API timestamps are ISO 8601 with timezone.
- No random/mock production readings.
- Each reading feeds the server's temperature and humidity checks in the same transaction (`api-contracts.md` section 4): they read the board's latest non-null readings by `received_at` through the `(component_id, received_at DESC)` index.
- The dashboard read routes and their queries are in `apps/api/src/services/dashboard.ts` (`api-contracts.md` section 3).

### 2.5 `DeviceEvent` / PostgreSQL `device_events`

Purpose: one row per event from the ESP32 Controller and per event the server raises itself. Migration `20261202000000_add_device_events`. The catalogue (codes, severities, Telegram categories, allowed payload fields, and detail lines) is `apps/api/src/lib/event-catalogue.ts`, following `device-communication.md` section 3.1.

Enum `event_severity`: `info`, `warning`, `critical`.

- `id` — UUID primary key.
- `component_id` — `device_components.id`, `ON DELETE RESTRICT`. The board that sent the event; for a server event, the board it concerns (the board that went offline or came back, or the ESP32 Controller for temperature and humidity).
- `device_event_id` — nullable text: the board's `event_id` (`api-contracts.md` section 4.2.1), with a check `char_length BETWEEN 1 AND 64`. Null for server events.
- `code` — text. Device codes: `access.granted`, `access.denied`, `alarm.access_failed`, `alarm.door_forced`, `alarm.shock`, `alarm.cleared`, `door.opened`, `door.closed`. Server codes: `device.offline`, `device.online`, `environment.temperature_high`, `environment.humidity_high`, and `camera.upload_failed`. The API checks the code against the catalogue; the database has no enum or check for it.
- `severity` — `event_severity`, not null, from the catalogue: Info for `access.granted`, `alarm.cleared`, and the door events; Warning for `access.denied` and every server event, including `camera.upload_failed`; Critical for `alarm.access_failed`, `alarm.door_forced`, and `alarm.shock`.
- `payload` — nullable JSONB: only the fields the catalogue allows for the code (`method` `rfid`/`pin`, `peak_g`), after checking them. Anything else the board sent is dropped and never stored, so it never holds an RFID identifier or PIN digits. Null when nothing is left, and always for server events.
- `occurred_at` — nullable timestamptz. For a device event, the device time when sent and plausible; null when left out, or when more than 5 min ahead of the server or before 2026-01-01 (stored as null, not refused). For a server event, when it happened: last heartbeat + 90 s for `device.offline`; the photo due time (`evidence_due_at`) for `camera.upload_failed`; the server time of the heartbeat or reading for the others.
- `received_at` — timestamptz, not null, the server time.
- `evidence_due_at` — nullable timestamptz (migration `20261203000000_add_evidence_photos`). Set to `received_at` + 60 s on a new `alarm.door_forced`, `alarm.shock`, or `alarm.access_failed` event: when its photo is due. Cleared when a photo links to the event, and when the photo check claims it (`api-contracts.md` section 4.2.2). Null for every other code.
- Indexes: unique `(component_id, device_event_id)`, the per-board idempotency key; PostgreSQL treats nulls as distinct, so server events never conflict. `(received_at DESC, id DESC)` for newest-first lists and the cleanup. A partial index `device_events_evidence_due_at_idx ON (evidence_due_at) WHERE evidence_due_at IS NOT NULL` for the photo check.

The `device_event_id` length check and the partial index cannot be expressed in `schema.prisma` and are hand-written SQL at the end of their migrations, like the checks in sections 2.3 and 2.4.

Rules (`apps/api/src/services/device-events.ts`):

- A device event is stored once per board and `event_id`; a repeat changes nothing (the insert skips duplicates, so parallel repeats store one row).
- A row and the Telegram message it causes commit in one transaction. A server event also commits with the state change that caused it: the `connectivity` transition (section 2.3) or the alert column claim. The row is written even when Telegram is off or the category is routed Off.
- `access.granted`, `access.denied`, and `alarm.cleared` are stored but never queue a message. `notification_deliveries` rows (section 2.10) have no foreign key to the event that caused them.
- Retention: rows are deleted 365 days after `received_at` by the cleanup that runs when the API starts and every 6 hours.
- `camera.upload_failed` is stored on the ESP32-CAM row when a photo alarm got no photo within 60 s and the camera has an active key, with its `camera.upload_failed` message in the same transaction.
- Alarm photos (section 2.7) point at their alarm row with `ON DELETE SET NULL`. A new photo alarm links the photos of its reason that arrived in the 60 s before it, in the same transaction as the row.
- The Alerts & Events read routes are in `api-contracts.md` section 3. Alerts have no lifecycle of their own (section 2.6). The official fixed alarm rules decide what an event means; do not derive alarm behavior from a frontend string.

### 2.6 Alerts

There is no alert table. Alerts & Events lists `device_events` rows, which users filter by severity, code, source, and time range. Alerts have no open, acknowledged, or cleared status. Add a table or a status column only when a feature needs that lifecycle.

Alarm thresholds are fixed in code. The schema has no user-managed threshold records.

### 2.7 `EvidencePhoto` / PostgreSQL `evidence_photos`

Purpose: one row per alarm photo from the ESP32-CAM; the image itself is a file under `EVIDENCE_DIR`, never in a database row. Migration `20261203000000_add_evidence_photos` (`device-communication.md` section 6). The upload contract is `api-contracts.md` section 4.2.2, the storage rules section 9.

Enum `alarm_reason`: `door_forced`, `shock`, `access_failed` (the camera's `PINTU`, `GUNCANG`, `AKSES`).

- `id` — UUID primary key, made by the API before the file is written; it is also the file name.
- `component_id` — `device_components.id`, `ON DELETE RESTRICT`: the ESP32-CAM that uploaded it.
- `event_id` — nullable, `device_events.id`, `ON DELETE SET NULL`: the alarm it is linked to, or `null` while unlinked.
- `reason` — `alarm_reason`, not null.
- `capture_id` — text, the camera's id for one alarm's photos, check `char_length BETWEEN 1 AND 64`.
- `sequence` — smallint, check `BETWEEN 1 AND 3`.
- `storage_key` — text, unique: `<yyyy>/<mm>/<uuid>.jpg` under `EVIDENCE_DIR`, from the UTC month of `received_at` and `id`, with a check that it matches `^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.jpg$`. Never taken from the client.
- `byte_size` — integer, check `BETWEEN 1 AND 307200` (300 KB).
- `sha256` — text, lowercase hex of the file, check `^[0-9a-f]{64}$`.
- `width`, `height` — smallint, from the JPEG frame header, each checked `BETWEEN 1 AND 4096`.
- `captured_at` — nullable timestamptz: the camera's `X-Captured-At` when plausible, otherwise `null`.
- `received_at` — timestamptz, not null, the server time; it decides the folder, the link window, and retention.
- Indexes: unique `(component_id, capture_id, sequence)`, the idempotency key; `(received_at DESC, id DESC)` for newest-first lists and the cleanup; `(event_id)` for the per-alarm count; unique `storage_key`.

The checks are hand-written SQL at the end of the migration, like those in sections 2.3 to 2.5. There is no upload-state column: a photo either has a row (stored) or never arrived, which the server reports as a `camera.upload_failed` event (section 2.5).

Rules (`apps/api/src/services/evidence.ts`, `apps/api/src/lib/evidence-store.ts`):

- The file is written and renamed into place before the row commits, and removed again when the transaction fails or the photo is a repeat, so a file on disk always has a row. Files have mode `0600`, folders `0700`.
- A repeat (same camera, `capture_id`, and `sequence`) changes nothing; the insert skips duplicates, so parallel repeats store one row and one file.
- Linking, on `received_at`, both ways: a new photo links to the latest alarm of its reason's code from the same SmartSafe received in the 60 s before it that has fewer than 3 photos (the candidate alarm rows are locked first); a new alarm links up to 3 unlinked photos of its reason from the 60 s before it, newest first; the photo check links photos from 60 s before to 60 s after the alarm before it raises `camera.upload_failed`. An alarm never has more than 3 photos.
- The photo's Telegram delivery (section 2.10) is queued in the same transaction, linked or not, when Telegram and the category's routing allow it.
- Retention: the cleanup that runs when the API starts and every 6 hours deletes photos 90 days after `received_at` in batches of 100, each file first and then the rows; a file that is already gone does not stop its row. Then it removes month folders older than the month before the cutoff's month, with any file left in them without a row.
- Access: Master and Member can view, only the Master can delete. The read, delete, and file routes are in `api-contracts.md` section 3. A delete removes the file first, then the row with its audit entry, the same order as the cleanup.

### 2.8 `NotificationDestination` / PostgreSQL `notification_destinations`

Purpose: the single Telegram bot and group used by this SmartSafe installation. Migration `20261107000000_add_notifications`.

Fields:

- `id` — always `1`. A check constraint keeps the table to one row: one bot, one group, no other provider.
- `enabled` — the global Telegram switch on the Telegram card.
- `chat_id` — the Telegram group chat ID, for example `-1001234567890`. Shown to the Master only.
- `bot_token_ciphertext` — the Bot Token encrypted with AES-256-GCM: base64 of a 12-byte IV, the 16-byte authentication tag, and the ciphertext. Associated data binds it to this purpose.
- `bot_token_key_id` — the first 16 hex characters of the SHA-256 digest of the encryption key. It tells whether the token was sealed with the key the API has now, without storing the key.
- `bot_token_hint` — the last 4 characters of the token, for a masked `••••AbCd` indicator.
- `bot_username` — the bot's username reported by Telegram when the token was checked.
- `updated_by_user_id` — the Master who saved it (`users.id`, `ON DELETE RESTRICT`), and `created_at`, `updated_at`.

Secret handling:

- The encryption key is `NOTIFICATION_SECRET_KEY` in `apps/api/.env`: 32 random bytes in base64, one key per environment. The API refuses to start without a valid key. It is never stored in the database.
- The full Bot Token is never returned by the API, written to a log, or sent to the browser.
- Replacing the token: the Master saves a new one through Configure Telegram. Replacing the key: put a new key in `.env`, restart the API, then the Master enters the Bot Token again. A token sealed with an old key reads as unreadable (`bot_token_key_id` differs or decryption fails), and nothing is sent until it is replaced. If the key may have leaked, also revoke the token in @BotFather.
- The same key also seals the Safe PIN verifier (section 2.12), bound to another purpose, so neither sealed value opens as the other. After a key change the Master must also save the safe PIN again: until then `GET /api/v1/device/config` answers `503 config_unavailable` and the ESP32 keeps the last PIN it applied.

### 2.9 `NotificationRoute` / PostgreSQL `notification_routes`

Purpose: whether each event category is delivered to the configured Telegram group.

Fields: `category` (primary key, a code from the catalogue below), `telegram_enabled`, `updated_by_user_id` (`ON DELETE RESTRICT`), `updated_at`.

The catalogue and its defaults live in code (`apps/api/src/lib/notification-catalogue.ts`). A category with no row uses its default, so the table holds only what the Master changed. `alarm.door_forced` is first in the list because it is the most serious alarm (`device-communication.md` section 9):

| Category code | Label | Default |
|---|---|---|
| `alarm.door_forced` | Safe forced open | On |
| `motion.unexpected` | Unexpected movement | On |
| `access.denied` | Access denied (3 failed attempts) | On |
| `door.state_changed` | Door state changed | Off |
| `environment.threshold` | Temperature / humidity alert | On |
| `device.connectivity` | Device offline / reconnected | On |
| `camera.upload_failed` | Camera upload failed | Off |

Routing changes Telegram delivery only. It does not change the fixed alarm thresholds, trigger rules, physical outputs, access validation, or local alarm behavior. The event-to-category mapping is in `device-communication.md` section 3.1.

The `access.denied` label says "3 failed attempts" because only the third failed access notifies. Categories are plain text checked in code, so adding or renaming one needs no migration.

### 2.10 `NotificationDelivery` / PostgreSQL `notification_deliveries`

Purpose: each Telegram message the API tried to send, for the Delivery history card, its summary, and the full-history modal.

Fields:

- `id` — UUID.
- `category` — a catalogue code, or `test` for a test message.
- `status` — `pending` (waiting for its first attempt or a retry), `delivered`, or `failed`.
- `attempt_count`, `next_attempt_at` (set while pending), `error_code` (the last failure, from the short list in `api-contracts.md` section 7), `finished_at`.
- `detail` — a short, safe line for the message text of an event, kept only while the row is pending and cleared when it finishes. Test messages have none.
- `occurred_at` — when the event happened (for a photo, its `captured_at`, otherwise its `received_at`); `created_at` — when the message was queued, shown as the delivery time.
- `kind` — enum `notification_kind`, `message` (default) or `photo`: a photo row is sent with `sendPhoto`.
- `evidence_id` — nullable, `evidence_photos.id`, `ON DELETE SET NULL`, indexed: the photo a `photo` row sends; `null` for messages and once the photo is deleted. A check allows it only on `photo` rows. The photo file is read when the row is sent, never copied into this table.

Meaning of the statuses:

- **Delivered**: Telegram answered `ok: true` to `sendMessage`, or to `sendPhoto` for a photo row, so the message or photo reached the group. It does not mean anyone read it.
- A photo row whose photo row or file is gone when it is sent fails as `photo_unavailable` without a retry. A disk read error other than a missing file counts as a failed attempt and is retried on the normal retry schedule with `error_code` `photo_unavailable`; after the last retry the row is `failed` with `photo_unavailable` (`api-contracts.md` section 7.4).
- **Failed**: every attempt failed, or the failure cannot be retried.
- **Sent** in the summary: every message queued in the period, including pending and failed ones. While a message is being retried the UI shows **Sending**.

Never stored: the Bot Token, the chat ID, the full message text after delivery, the photo itself, and raw Telegram responses or errors. The Telegram API URL contains the Bot Token, so failures are reduced to a code before they are saved or logged.

Retention: finished rows are deleted 90 days after `created_at` by the cleanup that runs every 6 hours. Pending rows are never deleted by it.

Audit: saving the Telegram configuration, sending a test message, and changing routing write `account_audit_logs` entries (section 2.1.2). There is no account to point at, so the target is the Master who acted.

### 2.11 Access records

There is no separate access table. Access results are `device_events` rows (`access.granted`, `access.denied`, `alarm.access_failed`; section 2.5) that keep only the access `method` (`rfid` or `pin`), never an RFID identifier or PIN digits.

### 2.12 `SafePin` / PostgreSQL `safe_pins`

Purpose: the safe PIN the Master sets for the ESP32 Controller to check locally (`device-communication.md` section 4.2, `architecture.md` section 6.1). Migration `20261204000000_add_safe_pin`. The PIN itself is never stored: only the verifier the ESP32 checks entries against.

Enum `safe_pin_algorithm`: `sha256`. Enum `safe_pin_mode` (migration `20261205000000_add_safe_pin_reset`): `custom`, `firmware_default`.

Fields (one row per SmartSafe, replaced on every save):

- `smart_safe_id` — primary key, `smart_safes.id`, `ON DELETE RESTRICT`.
- `config_version` — integer, `1` for the first PIN and one more on every save, with a check `config_version BETWEEN 1 AND 2147483647`. `0` in the heartbeat answer means "no row". The save is one `INSERT … ON CONFLICT DO UPDATE` on the primary key, so parallel saves queue on the row and each gets its own version.
- `algorithm` — `safe_pin_algorithm`, default `sha256`.
- `mode` — `safe_pin_mode`, default `custom`. `firmware_default` after a reset: the verifier columns are then null. A hand-written check makes `custom` require both verifier columns and `firmware_default` forbid them.
- `verifier_ciphertext` — the salt (16 random bytes, new on every save) and the hash SHA-256(salt bytes ‖ 6 ASCII digits), both in hex as `<salt>:<hash>`, sealed with AES-256-GCM under `NOTIFICATION_SECRET_KEY` with the purpose `safe-pin-verifier` bound in as associated data (the same secret box as the Bot Token, section 2.8). Base64 of a 12-byte IV, the 16-byte tag, and the ciphertext. Opened only for `GET /api/v1/device/config` (ESP32 Controller).
- `verifier_key_id` — the first 16 hex characters of the SHA-256 digest of the key, with a check `^[0-9a-f]{16}$`, like `bot_token_key_id`. A row sealed with another key, or altered, cannot be opened, and the config route answers `503 config_unavailable` until the Master saves the PIN again.
- `set_by_user_id` — the Master who saved it, `users.id`, `ON DELETE RESTRICT`, indexed.
- `set_at` — the save time, returned as `set_at` in the status.

The three checks are hand-written SQL at the end of the migration, like those in `add_evidence_photos`. The same migration adds `device_components.applied_config_version` and `config_applied_at` (section 2.3) with the check on `applied_config_version`.

Rules (`apps/api/src/services/safe-pin.ts`, `apps/api/src/lib/safe-pin.ts`):

- Only the Master can save, after entering the password again (`api-contracts.md` section 8.4). The history of saves is the `device.safe_pin_set` entries in `account_audit_logs` (section 2.1.2), which hold only the version.
- No API route deletes the row. A reset (`api-contracts.md` section 8.4) keeps the row, sets `mode` to `firmware_default`, deletes the verifier, and bumps `config_version`; it is audited as `device.safe_pin_reset`.
- The status (`api-contracts.md` section 8.1) compares `config_version` with the ESP32 Controller's `applied_config_version`: no row is `not_set`, equal is `applied` (with `config_applied_at`), anything else is `pending`.
- A PIN of 6 digits from 1 to 4 has 4,096 combinations, so anyone with a verifier (a database dump together with the key, the ESP32's flash, or the ESP32 Controller's Device Key) can find the PIN quickly. Sealing keeps a dump without the key from giving it away; the real controls are listed in `api-contracts.md` section 4.2.3.
- Retention: kept while the SmartSafe exists.

## 3. Relationship sketch

```mermaid
erDiagram
  USER_ACCOUNT ||--o{ USER_ACCOUNT : creates_member
  USER_ACCOUNT ||--o{ SESSION : owns
  SMART_SAFE ||--|{ DEVICE_COMPONENT : has
  SMART_SAFE ||--o| SAFE_PIN : checks_with
  USER_ACCOUNT ||--o{ SAFE_PIN : sets
  DEVICE_COMPONENT ||--o{ DEVICE_KEY : authenticates_with
  DEVICE_COMPONENT ||--o{ TELEMETRY_READING : reports
  DEVICE_COMPONENT ||--o{ DEVICE_EVENT : records
  DEVICE_COMPONENT ||--o{ EVIDENCE_PHOTO : captures
  DEVICE_EVENT o|--o{ EVIDENCE_PHOTO : related_to
  EVIDENCE_PHOTO o|--o{ NOTIFICATION_DELIVERY : sent_as
  USER_ACCOUNT ||--o{ PASSWORD_RECOVERY_CHALLENGE : requests
  DEVICE_EVENT ||--o{ NOTIFICATION_DELIVERY : may_trigger
  NOTIFICATION_DESTINATION ||--o{ NOTIFICATION_ROUTE : receives
  EVENT_CATEGORY ||--o{ NOTIFICATION_ROUTE : routed_by
```

A conceptual view of the tables in section 2. A notification delivery has no foreign key to its event; the `may_trigger` link is conceptual. A photo delivery has a real foreign key to its photo (`evidence_id`, section 2.10). `EVENT_CATEGORY` is a catalogue in code, not a table. Alerts and access records are `device_events` rows (sections 2.6 and 2.11).

## 4. Rules for schema changes

Follow these when adding or changing tables:

- Enforce the approved account identity constraints (email unique among active accounts) in the database and on the backend.
- Use foreign keys or equivalent integrity controls for account creator, device, event, evidence, recovery challenge, and notification destination relationships.
- Index the event and telemetry time queries that the dashboard uses.
- Use transactions for account creation/provisioning and for multi-step changes that must remain consistent.
- Give every high-volume table a retention period and paginate its reads.
- Use stable event codes and enums/catalogs; do not use arbitrary UI titles as identifiers.
- Separate measured time from received time if device clock drift is relevant.
- Design duplicate ingestion handling/idempotency if devices retry after timeouts.
- Use deletion/deactivation policy that preserves required audit data without retaining unnecessary personal data.
- Keep file storage keys private; serve files only through an authorized API route.
