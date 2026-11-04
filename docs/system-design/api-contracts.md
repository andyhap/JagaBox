# SmartSafe API Contracts

**Status:** Section 2.1 lists the implemented routes, and their contracts are in sections 4.3, 5.3, 5.4, and 6. All other routes and payloads remain **PROPOSAL**, not evidence that endpoints exist. Bun + Elysia, PostgreSQL with Prisma, and hybrid Web/Mobile authentication are confirmed architectural decisions. Recovery email uses Resend. Device transport and final deployment configuration remain TBD. The API will be hosted on a VPS and served under `/api` on the same domain as the web client; this is not configured yet.

Related docs: [`architecture.md`](./architecture.md), [`data-flow.md`](./data-flow.md), [`database.md`](./database.md), [`authentication.md`](./authentication.md), and [`authorization.md`](./authorization.md).

## 1. Contract principles

- The Bun + Elysia API is the trusted server-side boundary for application authentication, authorization, data validation, account lifecycle, notification configuration, device ingestion, and protected evidence access.
- The frontend is a React + TypeScript + Vite SPA in `apps/web/`; the Bun + Elysia API lives in `apps/api/`. It must not treat a Figma prototype or mock state as a real API result.
- Validate all input server-side, including query parameters, request bodies, upload content, and device messages.
- Do not expose passwords, password hashes, recovery codes, Telegram bot tokens, Discord webhooks, device secrets, raw internal errors, or unnecessary sensitive RFID identifiers.
- Use a consistent timestamp policy and explicit timezone; ISO 8601 with timezone is preferred for API timestamps.
- Return safe, consistent validation/auth/not-found/rate-limit/service errors. Do not return stack traces or provider secrets.
- Bound request sizes and result counts. Paginate event/evidence collections where needed.
- Consider device retries, duplicate payloads, request timeouts, idempotency, and out-of-order event timestamps.
- Use HTTPS/TLS and certificate verification in production.
- Web authentication uses a server-side session token in an HttpOnly cookie; state-changing cookie-authenticated requests require CSRF protection.
- Expo (React Native) uses an opaque random session token in `Authorization: Bearer`; store it in platform secure storage backed by Android Keystore/iOS Keychain.
- Store only a hash of opaque session tokens in PostgreSQL. Do not use JWT as an implicit substitute for the agreed opaque token.
- Web and Mobile share the same user identity, session table, expiry/revocation checks, and authorization service.
- Device authentication mechanism remains TBD.
- Route notification delivery from the server. Never send a Telegram token or Discord webhook to a browser client to deliver a message directly.
- Unlock from the mobile app (one-time code and remote command) is approved for the Master only. Its routes are proposals in section 8.1. Return an unlock code only in the response that issues it, and never log it.

## 2. Status vocabulary

- **CONFIRMED requirement** — feature/behavior has been agreed, but this does not imply that a route already exists.
- **PROPOSAL** — candidate route/operation for implementation review.
- **TBD** — request/response details or policies are not yet decided.

All candidate routes below are PROPOSAL unless explicitly found in the actual `apps/api/` source code and verified. Section 2.1 lists the routes currently implemented. The web client calls the auth, recovery, profile, and account routes through `apps/web/src/lib/api/`.

## 2.1 Routes currently implemented in the repository

| Method | Endpoint | Current behavior | Status |
|---|---|---|---|
| `GET` | `/` | Returns API name and a simple running status | Implemented local scaffold |
| `GET` | `/health` | Returns a health/status JSON payload | Implemented local scaffold |
| `POST` | `/api/v1/auth/login` | Verifies credentials and creates a session | Implemented, see section 5.3 |
| `POST` | `/api/v1/auth/logout` | Revokes the current session | Implemented, see section 5.3 |
| `GET` | `/api/v1/auth/me` | Returns the current session state | Implemented, see section 5.3 |
| `POST` | `/api/v1/auth/password-recovery/request-code` | Sends a recovery code | Implemented, see section 5.4 |
| `POST` | `/api/v1/auth/password-recovery/verify-code` | Exchanges a code for a recovery grant | Implemented, see section 5.4 |
| `POST` | `/api/v1/auth/password-recovery/reset` | Sets a new password with the grant | Implemented, see section 5.4 |
| `GET` | `/api/v1/profile` | Returns the signed-in user's profile | Implemented, see section 4.3 |
| `PATCH` | `/api/v1/profile` | Updates the Master's name | Implemented, see section 4.3 |
| `POST` | `/api/v1/profile/change-password` | Changes the signed-in user's password | Implemented, see section 4.3 |
| `GET` | `/api/v1/accounts` | Lists active accounts | Implemented, see section 6.2 |
| `POST` | `/api/v1/accounts` | Creates a Member | Implemented, see section 6.2 |
| `DELETE` | `/api/v1/accounts/{accountId}` | Deactivates a Member | Implemented, see section 6.2 |

Schema validation runs before the session check, so a request with an invalid body gets `422` even without a session. This reveals only the field shape documented here, never account data.

`GET /` and `GET /health` are a connectivity smoke test, not the production API contract.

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

## 4.3 Profile and account-security operations (implemented)

These operations support the accepted Settings / Profile (Account) handoff.

| Method | Endpoint | Purpose | Important safeguards / policy |
|---|---|---|---|
| `GET` | `/api/v1/profile` | Read the authenticated user's own profile for the Settings form | Return only safe profile fields; derive user identity from the validated session |
| `PATCH` | `/api/v1/profile` | Update the authenticated user's name | Master only; validate name; email is read-only until a verification flow exists; never accept user ID/role as authority from the client |
| `POST` | `/api/v1/profile/change-password` | Change the authenticated user's password | Master and Member; require current or temporary password, validate new password (12 to 128 characters) and confirmation, hash with Argon2id; revoke all other sessions of that user and keep the current one; cancel any open recovery code or grant |

`GET` and `PATCH /api/v1/profile` return `{ id, name, email, role }`. `PATCH` takes `{ name }` and ignores any other field.

`POST /api/v1/profile/change-password` takes `{ current_password, new_password, confirm_password }` and returns `204`. It is the only profile route open to a session with `must_change_password`.

Profile routes also return the session errors in section 5.3. `PATCH` returns `403 forbidden` for a Member.

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `temporary_password_expired` | The session outlived its temporary password |
| `422` | `validation_failed` | `fields` names `current_password`, `new_password`, or `confirm_password`. The new password must differ from the current one |
| `429` | `rate_limited` | More than 5 attempts in 15 minutes for this user, with `Retry-After` |

The accepted Account Settings reference includes profile information, Manage accounts, and Account security. The visual handoff is `docs/design/handoffs/settings-account-design-handoff.md`. The Settings UI uses these endpoints.

## 5. Authentication and password recovery (implemented)

The authentication architecture is **CONFIRMED**. Login, logout, and `/auth/me` are implemented as described in section 5.3, and password recovery as described in section 5.4.

### 5.1 Confirmed authentication model

| Client | Transport | Client storage | Server authority |
|---|---|---|---|
| Web (React + Vite) | HTTPS + HttpOnly Cookie | Browser-managed cookie; JavaScript cannot read HttpOnly cookie | PostgreSQL-backed server-side session |
| Mobile (Expo (React Native)) | HTTPS + `Authorization: Bearer <opaque-token>` | Platform secure storage backed by Android Keystore / iOS Keychain | Same PostgreSQL-backed server-side session |

- Use cryptographically secure random opaque tokens, not JWT by default.
- Store only token hashes in `sessions`.
- Check expiry, revocation, and user active status for every protected request.
- Web cookie uses `HttpOnly`, `Secure` in production, `SameSite=Lax`, host-only scope, and `Path=/api`.
- Cookie-authenticated state-changing requests require a session-bound CSRF token in a request header (`X-CSRF-Token`). The token is issued with the login and `GET /api/v1/auth/me` responses.
- Web and API share one origin, so the web client needs no CORS. If a cross-origin client is added later, use an explicit allowlist.
- Mobile token must not be stored in ordinary AsyncStorage, localStorage, URLs, or logs.
- Logout revokes the current server-side session and clears the corresponding client credential.
- Sessions last 7 days, or 30 days with Remember me, with no idle timeout. Concurrent sessions are allowed.
- Token rotation remains TBD.
- While `must_change_password` is true, only `GET /api/v1/auth/me`, `POST /api/v1/profile/change-password`, and `POST /api/v1/auth/logout` are available. Other protected routes return `403`.

### 5.2 Route summary

| Method | Endpoint | Purpose | Important safeguards |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Authenticate a user and create a session | Body includes `client_type` (`web`, `android`, `ios`; omitted means `web`) and Remember me; validate credentials, rate-limit, create server-side session; web response sets HttpOnly cookie; mobile response returns opaque token; response reports `must_change_password` |
| `POST` | `/api/v1/auth/logout` | Revoke the current session | Identify current session via cookie or Bearer token; apply CSRF protection for cookie-authenticated requests |
| `GET` | `/api/v1/auth/me` | Return current session state | Return identity, role, `must_change_password`, and the CSRF token for web sessions; profile form data comes from `/api/v1/profile` |
| `POST` | `/api/v1/auth/password-recovery/request-code` | Request a recovery code | Backend sends through Resend from `no-reply@malp.web.id`; code expires after 10 minutes; 60-second resend cooldown; 5 requests per hour, per email and per IP; enumeration-safe `202` response |
| `POST` | `/api/v1/auth/password-recovery/verify-code` | Verify the six-digit code | 5 attempts per code, 10-minute expiry, one-time use; success returns a short-lived, one-time recovery grant; the challenge is found through the email |
| `POST` | `/api/v1/auth/password-recovery/reset` | Set a new password after successful verification | Called from the new-password overlay on `/forgot-password` with the recovery grant; revokes all sessions of that user, invalidates the grant and challenge, creates no session; the client then redirects to `/login` |

The Login screen's `Remember me` selects the 30-day server-side session; it must not be implemented as storing credentials or a raw token in browser storage.

The Forgot Password UI combines the six-digit code input and `Send verification code` action in one visual field/container. That layout does not imply that the send action is part of the code input payload. Name, email, and code are sent to their appropriate separate operations.

Recovery sends nothing when the name does not match or the account still has a temporary password, including after it expires. The response is the same in those cases. Do not reveal whether an email is registered through visibly different recovery-request responses. Never log or return the code. Do not consider recovery complete until the user can securely set a new password and the recovery grant/challenge is invalidated appropriately.

### 5.3 Implemented session routes

`POST /api/v1/auth/login` accepts only `Content-Type: application/json`:

```json
{ "email": "you@example.com", "password": "...", "remember_me": false, "client_type": "web" }
```

`remember_me` and `client_type` are optional. The response is the same for every client, with one credential field that depends on the transport:

```json
{
  "user": { "id": "...", "name": "...", "email": "you@example.com", "role": "master" },
  "must_change_password": false,
  "session": { "expires_at": "2026-11-09T10:53:40.597Z" },
  "csrf_token": "..."
}
```

- `web` sets the HttpOnly cookie `smartsafe_session` and returns `csrf_token`. The body never carries the session token.
- `android` and `ios` return `token` instead of `csrf_token` and set no cookie.
- `GET /api/v1/auth/me` returns the same shape. It includes `csrf_token` for cookie sessions and never returns `token`.
- `POST /api/v1/auth/logout` returns `204`. Cookie sessions must send `X-CSRF-Token`.
- These responses use `Cache-Control: no-store`.
- `Authorization` takes priority over the cookie. A malformed `Authorization` header returns `401` and does not fall back to the cookie.

| Status | `error.code` | Meaning |
|---|---|---|
| `400` | `invalid_body` | Body is not valid JSON |
| `401` | `invalid_credentials` | Wrong password, unknown email, deactivated account, or expired temporary password |
| `401` | `unauthenticated` | Credential is missing, invalid, expired, or revoked |
| `403` | `csrf_failed` | Cookie request without a valid CSRF token |
| `403` | `password_change_required` | The session must replace its temporary password first |
| `415` | `unsupported_media_type` | Login body was not sent as `application/json` |
| `422` | `validation_failed` | A field is missing or out of bounds |
| `429` | `rate_limited` | Too many login attempts; `Retry-After` gives the wait in seconds |

### 5.4 Implemented password recovery routes

All three routes accept only `Content-Type: application/json`, need no session, and use `Cache-Control: no-store`.

| Route | Body | Success |
|---|---|---|
| `request-code` | `{ name, email }` | `202` with `{ "resend_after_seconds": 60 }`, whether or not an email was sent |
| `verify-code` | `{ email, code }` | `200` with `{ "recovery_grant": "..." }`. No session is created |
| `reset` | `{ recovery_grant, new_password, confirm_password }` | `204`. All sessions of that user are revoked and none is created |

| Status | `error.code` | Meaning |
|---|---|---|
| `422` | `validation_failed` | A field is malformed, the password breaks the policy, or the confirmation differs |
| `422` | `invalid_code` | The code is wrong, expired, or out of attempts, or the email is unknown. The causes are not distinguished |
| `422` | `invalid_grant` | The grant is expired, used, unknown, or its account was deactivated |
| `429` | `rate_limited` | A limit was reached, with `Retry-After` in seconds |

## 6. Master/member account management (implemented)

### 6.1 Confirmed account rules

| Area | Decision |
|---|---|
| Master cardinality | Exactly one Master account per SmartSafe installation/workspace |
| Member provisioning | Master creates Member with a temporary password |
| First login | Member must change temporary password before normal application use |
| Member permissions | Read-only |
| Member removal | Soft delete / deactivate; preserve required history |
| Master protection | Sole Master cannot be removed through account management |
| Master bootstrap | One-time protected CLI command |
| Temporary password | Generated by the server, returned once in the create response, expires after 24 hours |
| Email | Unique among active accounts; a deactivated account's email can be used again |

Do not create a public Master-registration endpoint. Do not log generated passwords or expose them after the create response.

### 6.2 Routes

| Method | Endpoint | Purpose | Authorization requirement |
|---|---|---|---|
| `GET` | `/api/v1/accounts` | List accounts | Master only unless a later product decision defines a narrower Member view |
| `POST` | `/api/v1/accounts` | Create Member account | Master only; backend assigns `member` role and temporary-password/first-login policy; the response carries the temporary password once and must not be cached |
| `DELETE` | `/api/v1/accounts/{accountId}` | Deactivate Member account | Master only; reject Master target, self-target, inactive/invalid target as appropriate; perform soft delete/deactivation |

- Never accept a client-supplied role as authority to create a Master.
- Member must not create, remove, or modify other accounts.
- Backend authorization is mandatory; hiding controls in the UI is not sufficient.
- Deactivated accounts cannot authenticate.
- Preserve historical ownership and audit references; do not hard-delete records as part of normal Member removal.
- Enforce email uniqueness among active accounts at the database and service layers. A duplicate active email returns `409`.

`GET /api/v1/accounts` returns `{ accounts: [...] }` with active accounts only, Master first. Each account has `id`, `name`, `email`, `role`, `must_change_password`, `temp_password_expires_at`, and `created_at`.

`POST /api/v1/accounts` takes `{ name, email }` and returns `201` with `{ account, temporary_password }`. A `role` in the body is ignored. The temporary password appears only in this response, which uses `Cache-Control: no-store`.

`DELETE /api/v1/accounts/{accountId}` returns `204`.

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `forbidden` | The caller is not the Master |
| `403` | `master_protected` | The target is the Master, including the caller itself |
| `404` | `not_found` | The target is unknown or already deactivated |
| `409` | `email_taken` | The email belongs to an active account |
| `422` | `validation_failed` | Invalid `name`, `email`, or malformed `accountId` |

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

### 8.1 Unlock from the mobile app (PROPOSAL)

The scope is confirmed and Master-only; the flows are in [`data-flow.md`](./data-flow.md), section 2.3. The paths below are placeholders for review. The status values match the mobile demo (`apps/mobile/src/features/unlock/unlock-service.ts`).

| Method | Path | Purpose | Rules |
|---|---|---|---|
| `POST` | `/api/v1/smartsafe/unlock-codes` | Issue a one-time code for the keypad | Master only; rate-limited; returns the code and its expiry once |
| `GET` | `/api/v1/smartsafe/unlock-codes/{id}` | Read the code status | Master who issued it; `waiting`, `confirmed`, `expired`, `locked_out`, or `cancelled`; never returns the code again |
| `DELETE` | `/api/v1/smartsafe/unlock-codes/{id}` | Cancel an unused code | Master who issued it |
| `POST` | `/api/v1/smartsafe/remote-unlock` | Request a remote unlock | Master only; rate-limited; returns a request ID, not success |
| `GET` | `/api/v1/smartsafe/remote-unlock/{id}` | Read the command result | Master who requested it |

How the safe submits a typed code and receives a remote command depends on the device transport and authentication, which are not chosen (section 8).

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

Every error from the API uses this shape, except a body over the 1 MB limit, which Bun rejects before the application runs. `fields` appears only for field-level problems and never repeats a submitted value.

```json
{ "error": { "code": "validation_failed", "message": "Check the submitted values.", "fields": { "password": "..." } } }
```

Schema validation failures return `422`, and a malformed body returns `400`. Define consistent behavior for:

- `400`/validation errors — malformed or unsupported input.
- `401` — missing/invalid authentication where applicable.
- `403` — authenticated actor lacks permission.
- `404` — resource not found or not visible under policy.
- `409` — conflict such as account lifecycle constraints or duplicate/idempotency conflict, where applicable.
- `415` — the request body is not sent as `application/json` on login and recovery routes.
- Over 1 MB — refused by Bun, with no JSON error body. In the local test the connection was closed. Set a matching limit on the reverse proxy.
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
