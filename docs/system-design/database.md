# SmartSafe Database Design

**Status:** Conceptual data model, not a selected database engine, ERD approval, migration plan, or production schema. The backend choice is Bun + Elysia; the project team has not selected the database technology/schema in the current design decisions. Do not infer a database from the backend runtime or hosting provider.

Use [`architecture.md`](./architecture.md) for system boundaries and [`data-flow.md`](./data-flow.md) for lifecycle context. Proposed API operations live in [`api-contracts.md`](./api-contracts.md).

## 1. Current persistence decisions

### Confirmed requirements

- Bun + Elysia is the backend/API and will own server-side validation and authorization.
- The dashboard focuses on one SmartSafe device for the current product scope.
- The system needs account/profile data, current and historical sensor readings, events/alerts, evidence metadata, notification destinations/routing, and device connection state.
- Alarm rules are fixed for dashboard users; the dashboard must not persist user-configurable thresholds.
- Evidence images may be stored outside the relational/application database. The storage provider/bucket is TBD.

### Not yet decided

- Database engine/provider, versions, migrations, and deployment topology.
- Which high-frequency readings need durable history versus latest-state storage.
- Event/alert separation and exact catalogue/severity vocabulary.
- Account role cardinality, member permissions, provisioning, and removal lifecycle.
- OTP storage/expiry policy and email provider.
- Evidence storage provider, retention, object key, signed URL/access policy, size limits.
- Notification delivery attempts/history and audit requirements.
- Device heartbeat retention and sensor sampling/retention schedules.

Do not create production migrations or hard-code a DB-specific feature until the repository and team decision establish the database choice.

## 2. Conceptual entity model

The names below are conceptual labels. They are not mandatory SQL table names. Combine/split entities only after reviewing data volume, transaction boundaries, access patterns, and the chosen database.

### 2.1 `UserAccount`

Purpose: application identity and authorization data.

Conceptual fields:

- `id` — primary identifier.
- `name` — display/full name.
- `email` — sign-in/recovery address; uniqueness policy to be enforced when approved.
- `password_hash` — backend-managed password hash; never expose it to the client.
- `role` — conceptual values `master` or `member`.
- `status` — active/disabled/pending lifecycle, final allowed values TBD.
- `created_by_account_id` — optional reference to the master account that created a member.
- `created_at`, `updated_at`; optional `last_login_at` if required.

Rules/unknowns:

- Master can add/remove member accounts; the master account itself cannot be removed through the Profile account list.
- Number of master accounts, role permissions, email uniqueness, account invitation flow, and removal semantics are TBD.
- Backend authorization must verify the actor's role and target-account constraints. A role value sent by the browser is not trusted.

### 2.2 `PasswordRecoveryChallenge`

Purpose: support one-time password recovery verification.

Conceptual fields:

- `id`, `account_id` reference.
- `code_hash` or equivalent safe verifier rather than plain-text code storage where supported.
- `created_at`, `expires_at`, `attempt_count`, `used_at`, and a status/revocation marker if useful.
- Optional delivery correlation/provider status without storing the code in logs.

Policy TBD: provider, code lifetime, retry limit, resend cooldown, rate limit, invalidation rules, enumeration-safe response, and the reset-password operation after verification. Do not assume a verified code alone means the password is changed.

### 2.3 `Device`

Purpose: identity and registration of the SmartSafe and connected boards.

Conceptual fields:

- `id`, display name (for example `SmartSafe 01` is currently a UI placeholder), device identity/type.
- Main ESP32 and separate ESP32-CAM identities/relations, depending on the agreed schema.
- Firmware version if available, registration status, `last_seen_at`, and timestamps.
- Credential reference/hash metadata only; never a plaintext device secret.

Unknown: device identity format, one-to-one versus separate `DeviceComponent` records, enrollment process, auth mechanism, heartbeat cadence, offline threshold, and transport.

### 2.4 `TelemetryReading`

Purpose: store sensor measurements/state with provenance and time.

Conceptual fields:

- `id`, `device_id`, sensor key/type.
- Numeric/text/boolean value and unit, with a stable schema or typed value strategy to be determined.
- `measured_at` (device-measurement time), `received_at` (backend-received time), and optional quality/state marker.
- Optional source/fallback/firmware metadata needed for diagnosis.

Required consistency:

- Units and status vocabulary must match firmware's official semantics.
- Preserve timezone/UTC policy consistently; API timestamps should be unambiguous ISO 8601 values with timezone.
- No random/mock production readings.
- Sampling rate, retention, indexing, downsampling, and which metrics require history are TBD.

### 2.5 `Event`

Purpose: record state transitions or meaningful occurrences, such as access attempts, door changes, motion detections, device connectivity changes, and camera-upload outcomes.

Conceptual fields:

- `id`, `device_id`, event code/type, source component, severity if applicable.
- `title`/description or localized UI mapping strategy.
- `occurred_at`, `received_at`, and optional event payload/metadata validated by the backend.
- Correlation/idempotency key if duplicate ingestion must be detected.

Example codes (not final): `access.granted`, `access.denied`, `door.opened`, `door.closed`, `motion.detected`, `environment.threshold_exceeded`, `device.offline`, `camera.capture_failed`.

The event catalogue, severity, required payload, deduplication, ordering, and retention are TBD. The official fixed alarm rules must determine event/alert meaning; do not derive alarm behavior from a frontend string.

### 2.6 `Alert` (optional separate entity/view)

Purpose: represent an event classified as a user-visible alert or an alarm occurrence, if the implementation requires a lifecycle separate from Event.

Possible data: event reference, alert status, opened/cleared acknowledgement fields, and timestamps. Whether this is a separate table, a view over events, or an event status is TBD. Do not introduce a redundant table without an agreed use case.

Alarm thresholds remain fixed for dashboard users; there must be no user-managed threshold records in the normal dashboard settings schema unless the team changes that decision explicitly.

### 2.7 `Evidence`

Purpose: metadata for a captured image associated with a camera/event.

Conceptual fields:

- `id`, `device_id` and camera/device identity where known.
- `event_id` optional relationship if the trigger can be correlated reliably.
- `captured_at`, `received_at`, trigger type/source.
- `storage_key`/object reference, safe display metadata (content type, size, checksum if needed), and upload state.
- Failure detail in a safe/non-secret form where useful.

The binary image should normally reside in a dedicated storage service/object bucket rather than ordinary event rows. Actual provider, private/public access model, signed URL expiry, key layout, file type/size limits, retention, deletion process, and upload ownership are TBD.

### 2.8 `NotificationDestination`

Purpose: configured endpoint/channel for Telegram or Discord notifications.

Conceptual fields:

- `id`, provider (`telegram`/`discord`), display label, destination metadata (such as chat/channel identifier), configuration status, last test/delivery result and timestamp.
- Secret reference/secret-manager key or encrypted server-side material, according to approved implementation.

Security: never store full bot tokens/webhook URLs in browser-visible fields or logs. How secrets are stored, rotated, and tested is TBD. Only backend-owned configuration should hold the actual secret.

### 2.9 `NotificationRoute`

Purpose: configure which event categories are delivered to which notification destinations.

Conceptual fields: `id`, event type/category, destination reference, enabled flag, timestamps, optional delivery preference metadata.

Routing changes delivery only. It does not change the project's fixed alarm thresholds, physical outputs, access validation, or local alarm behavior. The final event-category matrix and default routes remain TBD.

### 2.10 `NotificationDelivery` (optional but likely useful)

Purpose: track verifiable attempts/results for notification delivery if auditability or UI status is required.

Potential fields: destination reference, event reference, attempt number, provider status, safe response classification, attempted/delivered timestamps, and retry scheduling metadata. Do not store provider secrets or full sensitive provider responses. Whether to use a separate entity and its retention is TBD.

### 2.11 `AccessRecord` (optional separate entity)

Access results may be represented as Event records with an access method, or by a separate entity if query/report requirements warrant it.

If separated, conceptual fields include `id`, device, method (`rfid`/`button`), result, occurred/received timestamps, and a privacy-safe credential reference. Do not persist/display raw sensitive RFID identifiers without a defined need and access policy. Final approach is TBD.

## 3. Relationship sketch

```mermaid
erDiagram
  USER_ACCOUNT ||--o{ USER_ACCOUNT : creates_member
  DEVICE ||--o{ TELEMETRY_READING : has
  DEVICE ||--o{ EVENT : emits
  DEVICE ||--o{ EVIDENCE : captures
  EVENT o|--o{ EVIDENCE : related_to
  USER_ACCOUNT ||--o{ PASSWORD_RECOVERY_CHALLENGE : requests
  EVENT ||--o{ NOTIFICATION_DELIVERY : may_trigger
  NOTIFICATION_DESTINATION ||--o{ NOTIFICATION_ROUTE : receives
  EVENT_CATEGORY ||--o{ NOTIFICATION_ROUTE : routed_by
```

This is an illustrative conceptual ER diagram. `EVENT_CATEGORY` may be an enum/config/catalog rather than a database table, and `NOTIFICATION_DELIVERY`, `ALERT`, and `ACCESS_RECORD` may be separate tables or modeled differently. Final cardinalities are TBD.

## 4. Proposed data integrity and query considerations

These are design recommendations to review after the DB engine and query patterns are known, not final migration instructions:

- Enforce the approved account identity constraints (likely unique email) in the database and on the backend.
- Use foreign keys or equivalent integrity controls for account creator, device, event, evidence, recovery challenge, and notification destination relationships.
- Index event/time queries used by Alerts & Events; index device/sensor/time queries if telemetry history is stored.
- Use transactions for account creation/provisioning and for multi-step changes that must remain consistent.
- Establish event/telemetry pagination and retention before storing high-volume sensor rows indefinitely.
- Use stable event codes and enums/catalogs; do not use arbitrary UI titles as identifiers.
- Separate measured time from received time if device clock drift is relevant.
- Design duplicate ingestion handling/idempotency if devices retry after timeouts.
- Use deletion/deactivation policy that preserves required audit data without retaining unnecessary personal data.
- Keep object storage keys private; authorize downloads through the Bun + Elysia API or an approved signed-URL strategy.

## 5. Questions to close before migrations

1. Which database engine and version does the project deploy?
2. Do sensor readings require full history, aggregates, or only latest values plus selected history?
3. What is the canonical event catalogue and which fields must every event contain?
4. Are Alert and Event different persisted entities or two views of the same event model?
5. Is the account email unique; how many master accounts exist; what permissions do members get?
6. Is member removal a soft delete/deactivation or a hard delete? What must happen to audit/event ownership?
7. How is a member initially provisioned (invitation, temporary password, other approved flow)?
8. Which email provider and OTP policy are selected?
9. Where are evidence files stored, with which privacy/retention/size rules?
10. Are notification deliveries and device heartbeat histories persisted, and for how long?
11. Which physical/access events are logged and how are credential identifiers minimized?
