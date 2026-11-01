# SmartSafe API Contracts

**Status:** API outline and candidate routes only. Except for the two local smoke-test routes noted below, routes and payloads in this document are **PROPOSAL**, not evidence that endpoints exist. Review them against the Bun + Elysia API conventions and the chosen authentication/session, database, device transport, and deployment setup before implementation. The team has selected Bun + Elysia for the backend; database, auth model, device transport, and final deployment configuration remain TBD. Vercel is a preferred hosting candidate, not a deployment already configured.

Related docs: [`architecture.md`](./architecture.md), [`data-flow.md`](./data-flow.md), and [`database.md`](./database.md).

## 1. Contract principles

- The Bun + Elysia API is the trusted server-side boundary for application authentication, authorization, data validation, account lifecycle, notification configuration, device ingestion, and protected evidence access.
- The frontend is a React + TypeScript + Vite SPA at the repository root; the Bun + Elysia API lives in `api/`. It must not treat a Figma prototype or mock state as a real API result.
- Validate all input server-side, including query parameters, request bodies, upload content, and device messages.
- Do not expose passwords, password hashes, recovery codes, Telegram bot tokens, Discord webhooks, device secrets, raw internal errors, or unnecessary sensitive RFID identifiers.
- Use a consistent timestamp policy and explicit timezone; ISO 8601 with timezone is preferred for API timestamps.
- Return safe, consistent validation/auth/not-found/rate-limit/service errors. Do not return stack traces or provider secrets.
- Bound request sizes and result counts. Paginate event/evidence collections where needed.
- Consider device retries, duplicate payloads, request timeouts, idempotency, and out-of-order event timestamps.
- Use HTTPS/TLS and certificate verification in production. Device authentication mechanism remains TBD.
- Route notification delivery from the server. Never send a Telegram token or Discord webhook to a browser client to deliver a message directly.
- Do not create a remote solenoid-unlock endpoint unless the team explicitly approves remote control scope and threat model.

## 2. Status vocabulary

- **CONFIRMED requirement** — feature/behavior has been agreed, but this does not imply that a route already exists.
- **PROPOSAL** — candidate route/operation for implementation review.
- **TBD** — request/response details or policies are not yet decided.

All candidate routes below are PROPOSAL unless explicitly found in the actual `api/` source code and verified. The two local smoke-test routes in section 2.1 are the only routes currently known to be implemented. No frontend screen calls them or any other API route yet.

## 2.1 Routes currently implemented in the repository

The current local scaffold in `api/src/index.ts` implements only these routes:

| Method | Endpoint | Current behavior | Status |
|---|---|---|---|
| `GET` | `/` | Returns API name and a simple running status | Implemented local scaffold |
| `GET` | `/health` | Returns a health/status JSON payload | Implemented local scaffold |

These routes are a connectivity smoke test, not the production API contract. They do not prove that database access, authentication, device ingestion, notifications, or evidence storage has been implemented.

## 3. Dashboard read endpoints (PROPOSAL)

| Method | Candidate endpoint | Purpose | Key contract requirements |
|---|---|---|---|
| `GET` | `/api/v1/smartsafe/overview` | Overview for the one configured SmartSafe | Return state, last-seen/update timestamps, and safe summary data the caller is authorized to see. |
| `GET` | `/api/v1/smartsafe/telemetry/latest` | Latest readings | Include sensor key, value, unit, measured time, received time if available, and quality/state. |
| `GET` | `/api/v1/smartsafe/events` | Event history | Support pagination; optional filters by time range, category, severity, source; exact query names TBD. |
| `GET` | `/api/v1/smartsafe/alerts` | Active/recent alerts if separated from event history | Whether this is a separate resource or a filtered event view is TBD. |
| `GET` | `/api/v1/smartsafe/evidence` | Evidence metadata | Return metadata and authorized image reference; never expose private bucket credentials. |

Authorization rules, pagination format, filters, default limits, sort order, field naming, and status vocabulary must be finalized against the implemented Bun + Elysia API.

## 4. Device ingestion endpoints (PROPOSAL)

| Method | Candidate endpoint | Purpose | TBD items |
|---|---|---|---|
| `POST` | `/api/v1/device/telemetry` | Receive sensor readings | Device authentication, payload envelope, batch size, units, deduplication, rate limit |
| `POST` | `/api/v1/device/events` | Receive device events | Event catalogue, severity, idempotency key, timestamp policy |
| `POST` | `/api/v1/device/evidence` | Upload or register photo evidence | Upload-vs-reference behavior, formats, max size, storage destination, auth, event relation |

If telemetry and events use a different route version or transport after reviewing firmware/network constraints, update this document and all consumers together. Do not let the frontend's REST proposal dictate the firmware transport without an explicit decision.

### 4.1 Conceptual telemetry body (illustrative, not final)

```json
{
  "device_id": "device-placeholder",
  "measured_at": "2026-10-27T10:00:00Z",
  "readings": [
    {
      "sensor": "temperature",
      "value": 27.4,
      "unit": "Cel"
    },
    {
      "sensor": "humidity",
      "value": 58,
      "unit": "%RH"
    }
  ]
}
```

This example only illustrates shape. The real device identity, auth header, sensor keys, unit vocabulary, data envelope, timestamp authority, value ranges, batch policy, response code, and error body are TBD. Values are examples, not real telemetry or alarm thresholds.

### 4.2 Conceptual event body (illustrative, not final)

```json
{
  "device_id": "device-placeholder",
  "event_id": "event-placeholder",
  "type": "motion.detected",
  "source": "MPU6050",
  "occurred_at": "2026-10-27T10:00:00Z",
  "severity": "warning",
  "metadata": {}
}
```

The event code and severity are illustrative. The final event catalogue must match the official group alarm table and device behavior. Do not infer severity from the event name or hard-code this example as a confirmed trigger.

## 5. Authentication and password recovery (PROPOSAL)

| Method | Candidate endpoint | Purpose | Important safeguards / unresolved policy |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Authenticate a user | Auth/session scheme, validation, rate limit, and response design TBD |
| `POST` | `/api/v1/auth/logout` | End the current session | CSRF/session invalidation rules depend on the selected cookie/session or token-based auth setup |
| `GET` | `/api/v1/auth/me` | Return current user/profile-safe fields | Must return only permitted non-secret fields |
| `POST` | `/api/v1/auth/password-recovery/request-code` | Request a recovery code | Name + registered email are part of the designed UX; email provider, expiry, resend cooldown, rate limiting, and enumeration-safe response TBD |
| `POST` | `/api/v1/auth/password-recovery/verify-code` | Verify the six-digit code | Attempts, expiry, one-time use, challenge identity, and response body TBD |
| `POST` | `/api/v1/auth/password-recovery/reset` | Set a new password after successful verification | New-password screen/flow not yet designed; define a secure short-lived recovery grant or equivalent before implementing |

The Forgot Password UI combines the six-digit code input and `Send verification code` action in one visual field/container. That layout does not imply that the send action is part of the code input payload. Name, email, and code should be sent to the appropriate separate operations according to the final contract.

Do not reveal whether an email is registered through visibly different recovery-request responses. Never log or return the code. Do not consider the flow complete until the verified user can securely set a new password and the recovery grant/challenge is invalidated appropriately.

## 6. Master/member account management (PROPOSAL)

| Method | Candidate endpoint | Purpose | Authorization requirement |
|---|---|---|---|
| `GET` | `/api/v1/accounts` | List accounts visible to current user/master | Apply account-scoped permissions; response contains no password/secret material |
| `POST` | `/api/v1/accounts` | Master creates a member account | The Elysia backend must verify master permissions and the approved provisioning flow |
| `DELETE` | `/api/v1/accounts/{accountId}` | Master removes a member account | Must reject master self-removal and unauthorized/invalid targets; soft-delete vs hard-delete TBD |

The UI lives inside `Settings / Profile`, not a separate Settings tab. The master row must not have a Remove action; member rows may display it. This is only a UX rule: The Elysia backend must enforce the same constraint even if a client calls the endpoint directly.

TBD before locking the contract:

- Whether there is exactly one master account or multiple.
- Member role capabilities.
- Email invitation versus temporary password versus another provisioning approach.
- First-login password setup and email verification requirements.
- Whether `DELETE` means deactivation, soft deletion, or hard deletion and how event/audit records retain ownership.
- Add/Remove success, conflict, last-master protection, and validation responses.

## 7. Notification settings and delivery (PROPOSAL)

| Method | Candidate endpoint | Purpose | Security notes |
|---|---|---|---|
| `GET` | `/api/v1/settings/notifications` | Retrieve safe destination/routing configuration | Never return full token or webhook secret |
| `PUT` | `/api/v1/settings/notifications/destinations/telegram` | Create/update Telegram destination configuration | Bot token must remain server-side; request/response field policy TBD |
| `POST` | `/api/v1/settings/notifications/destinations/telegram/test` | Test configured Telegram destination | Return a verifiable safe result; don't expose provider credentials/errors |
| `PUT` | `/api/v1/settings/notifications/destinations/discord` | Create/update Discord destination | Webhook is a secret; server-side storage only |
| `POST` | `/api/v1/settings/notifications/destinations/discord/test` | Test Discord destination | Return a verifiable safe result |
| `PUT` | `/api/v1/settings/notifications/routing` | Set destination per event category | Route only known event categories; does not change fixed alarm rules |

The frontend can show masked credential placeholders and statuses such as Not configured, Testing, Connected, Test failed, or Delivery failed only when the backend reports the corresponding verified state. The final set of categories, channel defaults, request payloads, retries, delivery-attempt history, and secret rotation process are TBD.

### Conceptual notification-routing body (illustrative)

```json
{
  "routes": [
    {
      "event_type": "motion.detected",
      "destinations": ["telegram", "discord"],
      "enabled": true
    }
  ]
}
```

The event code and destinations in this example are illustrative. Do not treat them as the team's final delivery matrix.

## 8. Device connection and status operations (PROPOSAL / TBD)

The Settings / Device Connection screen anticipates registering ESP32/ESP32-CAM, showing connection status, and testing communication. The actual endpoint list is not approved yet.

Possible operations to design after the device transport/auth model is agreed:

- Register/identify a device.
- Read device registration/configuration status without exposing secrets.
- Submit/read heartbeat or last-seen information.
- Test connectivity from the trusted server/device path.
- Retrieve firmware/version metadata if the firmware reports it.

Do not implement these as final routes until device identity, enrollment, transport (HTTP(S)/MQTT/WebSocket/etc.), authentication, endpoint exposure, heartbeat interval, stale/offline timeout, and ESP32-to-ESP32-CAM coordination are confirmed. The current design does not select a protocol.

## 9. Evidence metadata and image upload (PROPOSAL / TBD)

The evidence UI needs metadata such as evidence ID, related event ID where known, capture time, trigger type, source camera, upload status, and a storage reference. The final upload API must decide whether the image is posted directly to the Elysia API or uploaded through a server-issued storage mechanism.

Minimum contract questions:

- Accepted file types and maximum byte size.
- Device authentication and authorization for upload.
- Storage provider/bucket, private-access strategy, object key format, and retention/deletion policy.
- Validation of file content versus supplied MIME type/filename.
- Whether event correlation is mandatory, optional, or unavailable for some images.
- How failure/pending/retry status is communicated.
- Whether evidence URLs are short-lived signed URLs or authorized backend proxy routes.

Do not expose a public bucket or return storage credentials to the browser as a workaround. Actual provider and endpoints are TBD.

## 10. Error and response contract requirements

Exact envelope/status codes should follow the chosen API conventions once the Elysia implementation is inspected. At minimum, define consistent behavior for:

- `400`/validation errors — malformed or unsupported input.
- `401` — missing/invalid authentication where applicable.
- `403` — authenticated actor lacks permission.
- `404` — resource not found or not visible under policy.
- `409` — conflict such as account lifecycle constraints or duplicate/idempotency conflict, where applicable.
- `413` — upload/request too large.
- `422` — semantic validation errors if selected for the final API contract.
- `429` — rate limited, such as repeated recovery-code requests or login attempts.
- `5xx`/provider errors — service failure, safely represented without stack trace, token, webhook, or provider secret.

This is a contract-design checklist, not a demand to use every code on every endpoint. The Elysia API should have a consistent safe error shape, field-level validation detail where appropriate, request correlation IDs if available, and idempotency/retry guidance for device ingestion and provider tests.

## 11. Cross-layer acceptance criteria

- [ ] Each endpoint and payload in production is documented and verified against Elysia routes, schemas, handlers, and services.
- [ ] Frontend types/client functions match the actual backend response contract rather than duplicating loosely typed response handling.
- [ ] Device messages are authenticated and schema-validated.
- [ ] Timestamps and event codes are consistent across firmware, database, API, notifications, and UI.
- [ ] Account authorization is enforced server-side; master cannot remove itself through member-removal operations.
- [ ] Password recovery is time-bounded, rate-limited, enumeration-safe, and includes a new-password step after verification.
- [ ] Provider secrets and device secrets never appear in browser responses/logs.
- [ ] Notification route changes do not alter the fixed alarm thresholds/rules.
- [ ] Evidence file uploads are validated, access-controlled, and stored according to an approved retention policy.
- [ ] A prototype/mock state never claims an operation succeeded without a real verified backend result.
