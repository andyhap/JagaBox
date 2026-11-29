# SmartSafe API Contracts

**Status:** Section 2.1 lists the implemented routes, and their contracts are in sections 4.3, 5.3, 5.4, 6, and 7. All other routes and payloads remain **PROPOSAL**, not evidence that endpoints exist. Bun + Elysia, PostgreSQL with Prisma, and hybrid Web/Mobile authentication are confirmed architectural decisions. Recovery email uses Resend. Device transport is HTTPS with a per-board token (decided 25 Nov 2026, `device-communication.md`); the final deployment configuration remains TBD. The API will be hosted on a VPS and served under `/api` on the same domain as the web client; this is not configured yet.

Related docs: [`architecture.md`](./architecture.md), [`data-flow.md`](./data-flow.md), [`database.md`](./database.md), [`authentication.md`](./authentication.md), and [`authorization.md`](./authorization.md).

## 1. Contract principles

- The Bun + Elysia API is the trusted server-side boundary for application authentication, authorization, data validation, account lifecycle, notification configuration, device ingestion, and protected evidence access.
- The frontend is a React + TypeScript + Vite SPA in `apps/web/`; the Bun + Elysia API lives in `apps/api/`. It must not treat a Figma prototype or mock state as a real API result.
- Validate all input server-side, including query parameters, request bodies, upload content, and device messages.
- Do not expose passwords, password hashes, recovery codes, Telegram bot tokens, device secrets, raw internal errors, or unnecessary sensitive RFID identifiers.
- Use a consistent timestamp policy and explicit timezone; ISO 8601 with timezone is preferred for API timestamps.
- Return safe, consistent validation/auth/not-found/rate-limit/service errors. Do not return stack traces or provider secrets.
- Bound request sizes and result counts. Paginate event/evidence collections where needed.
- Consider device retries, duplicate payloads, request timeouts, idempotency, and out-of-order event timestamps.
- Use HTTPS/TLS and certificate verification in production.
- Web authentication uses a server-side session token in an HttpOnly cookie; state-changing cookie-authenticated requests require CSRF protection.
- Expo (React Native) uses an opaque random session token in `Authorization: Bearer`; store it in platform secure storage backed by Android Keystore/iOS Keychain.
- Store only a hash of opaque session tokens in PostgreSQL. Do not use JWT as an implicit substitute for the agreed opaque token.
- Web and Mobile share the same user identity, session table, expiry/revocation checks, and authorization service.
- Devices authenticate with `Authorization: Bearer jbx_dev_…`, a per-board token; the server stores only its SHA-256 hash (`device-communication.md` section 4).
- Route Telegram notification delivery from the server. Never send the Bot Token to a browser client to deliver a message directly.
- Do not create a remote solenoid-unlock endpoint unless the team explicitly approves remote control scope and threat model.

## 2. Status vocabulary

- **CONFIRMED requirement** — feature/behavior has been agreed, but this does not imply that a route already exists.
- **PROPOSAL** — candidate route/operation for implementation review.
- **TBD** — request/response details or policies are not yet decided.

All candidate routes below are PROPOSAL unless explicitly found in the actual `apps/api/` source code and verified. Section 2.1 lists the routes currently implemented. The web client calls the auth, recovery, profile, account, and notification routes through `apps/web/src/lib/api/`.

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
| `GET` | `/api/v1/settings/notifications` | Returns the Telegram configuration status and routing | Implemented, see section 7.1 |
| `PUT` | `/api/v1/settings/notifications/destinations/telegram` | Saves the Telegram bot and group | Implemented, see section 7.1 |
| `POST` | `/api/v1/settings/notifications/destinations/telegram/test` | Sends a test message | Implemented, see section 7.1 |
| `PUT` | `/api/v1/settings/notifications/routing` | Saves per-category routing | Implemented, see section 7.2 |
| `GET` | `/api/v1/settings/notifications/deliveries` | Returns the delivery summary and history | Implemented, see section 7.3 |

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
| `POST` | `/api/v1/device/telemetry` | Receive sensor readings | Payload fields and envelope, units, route shape. Decided: Bearer device token, 60 s interval, `event_id` idempotency (`device-communication.md` sections 3 and 4) |
| `POST` | `/api/v1/device/events` | Receive device events | Payload fields, route shape. Decided: catalogue and severities (`device-communication.md` section 3.1), `event_id` idempotency, device time with `received_at` fallback |
| `POST` | `/api/v1/device/evidence` | Upload or register photo evidence | Payload fields, route shape. Decided: direct upload by ESP32-CAM, JPEG, 300 KB × 3 starting limit, private VPS storage, 60 s event link (`device-communication.md` section 6) |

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
  "code": "alarm.shock",
  "occurred_at": "2026-10-27T10:00:00Z",
  "payload": {}
}
```

The shape above is only an illustration of an older proposal. The event body, codes, and severities that apply are in `device-communication.md` section 3 (example body) and section 3.1 (catalogue). Do not hard-code this example as a trigger.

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

The Login screen's `Remember me` selects the 30-day server-side session, and the mobile app always sends `remember_me: true`; it must not be implemented as storing credentials or a raw token in browser storage.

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

## 7. Notification settings and delivery

Decided by the project owner on 7 Nov 2026 and implemented in `apps/api/src/routes/notifications.ts`. There is **one Telegram bot and one Telegram group**; Discord and multiple destinations are out of scope. Storage is described in `database.md` sections 2.8 to 2.10.

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/v1/settings/notifications` | Telegram configuration status and routing | Master |
| `PUT` | `/api/v1/settings/notifications/destinations/telegram` | Save the Bot Token, group chat ID, and global switch | Master |
| `POST` | `/api/v1/settings/notifications/destinations/telegram/test` | Send a test message now and return its result | Master |
| `PUT` | `/api/v1/settings/notifications/routing` | Turn Telegram delivery on or off per event category | Master |
| `GET` | `/api/v1/settings/notifications/deliveries` | Delivery summary and history | Master and Member |

All responses use `Cache-Control: no-store`. A Member gets `403 forbidden` from the Master routes. Messages to Telegram are sent only by the API; the browser never receives the Bot Token.

### 7.1 Telegram configuration

`GET /api/v1/settings/notifications` returns:

```json
{
  "telegram": {
    "configured": true,
    "enabled": true,
    "token_readable": true,
    "bot_token_hint": "AbCd",
    "bot_username": "smartsafe_bot",
    "chat_id": "-1001234567890",
    "updated_at": "2026-11-07T08:00:00.000Z",
    "last_test": { "id": "…", "category": "test", "status": "delivered", "error_code": null, "sent_at": "2026-11-07T08:01:00.000Z" }
  },
  "routes": [
    { "category": "motion.unexpected", "telegram_enabled": true }
  ]
}
```

- Before the first save, `configured`, `enabled`, and `token_readable` are `false`, and the other `telegram` fields are `null`.
- `bot_token_hint` is the last 4 characters of the token, shown as `••••AbCd`. The full token is never returned.
- `token_readable` is `false` when the stored token was sealed with a different `NOTIFICATION_SECRET_KEY`. Nothing is sent until the Master saves the token again.
- `last_test` is the newest test message still in the delivery history, or `null`.
- `routes` always lists the seven categories in `database.md` section 2.9, in that order.

`PUT /api/v1/settings/notifications/destinations/telegram` takes:

```json
{ "bot_token": "123456789:AA…", "chat_id": "-1001234567890", "enabled": true }
```

- `bot_token` is optional once a readable token is saved: leave it out to keep the current token. It is required on the first save and when the stored token is unreadable.
- Format checks: `bot_token` is `<5 to 15 digits>:<30 to 60 letters, digits, _ or ->`; `chat_id` is a whole number, optionally negative, of up to 20 digits.
- A new token is checked with Telegram `getMe` before it is saved. The chat ID is not checked here; Test Telegram does that.
- Returns `200` with `{ "telegram": … }` as above.

`POST /api/v1/settings/notifications/destinations/telegram/test` sends one message straight away, without retries, records it in the history with category `test`, and returns `200` with `{ "delivery": … }` (fields as in section 7.3). A failed send is still `200`, with `status: "failed"` and an `error_code`. It works while the global switch is off, so the Master can test before turning it on. Limited to 5 per Master per 10 minutes.

| Status | `error.code` | Meaning |
|---|---|---|
| `403` | `forbidden` | The caller is not the Master |
| `409` | `telegram_not_configured` | Test requested before a configuration is saved |
| `409` | `telegram_token_unreadable` | Test requested while the stored token is unreadable |
| `422` | `validation_failed` | Bad format, missing `bot_token`, or Telegram rejected the token (`fields.bot_token`) |
| `429` | `rate_limited` | Too many test messages; `Retry-After` says when to try again |
| `502` | `telegram_unavailable` | Telegram could not be reached to check a new token. Nothing was saved |

### 7.2 Routing

`PUT /api/v1/settings/notifications/routing` takes `{ "routes": [{ "category": "door.state_changed", "telegram_enabled": true }] }` with 1 to 7 entries (the limit follows the catalogue length), each category once, and returns `200` with the full `{ "routes": [...] }`. An unknown or repeated category is `422 validation_failed`. Routing decides whether a category is sent to the group; it never changes the fixed alarm rules.

### 7.3 Delivery history

`GET /api/v1/settings/notifications/deliveries?limit=20&cursor=…` returns:

```json
{
  "summary": { "since": "2026-11-06T08:00:00.000Z", "sent": 24, "delivered": 23, "failed": 1 },
  "deliveries": [
    { "id": "…", "category": "motion.unexpected", "status": "delivered", "error_code": null, "sent_at": "2026-11-07T07:32:00.000Z" }
  ],
  "next_cursor": "…"
}
```

- `summary` covers the last 24 hours. `sent` counts every queued message, including pending and failed ones.
- `deliveries` is newest first. `limit` is 1 to 50 (default 20). Pass `next_cursor` back as `cursor` for the next page; it is `null` on the last page. The card asks for 4 rows and the full-history modal pages by 20 with Load more. A malformed cursor is `422 validation_failed`.
- `status` is `pending` (shown as Sending), `delivered`, or `failed`. **Delivered** means Telegram accepted the message into the group, not that anyone read it.
- Each row carries only these fields. The Bot Token, chat ID, message text, and raw Telegram errors never appear.

`error_code` values:

| Code | Meaning | Retried |
|---|---|---|
| `timeout` | Telegram did not answer within 10 seconds | Yes |
| `network_error` | Telegram could not be reached | Yes |
| `rate_limited` | Telegram asked to slow down (HTTP 429) | Yes, after its `retry_after` |
| `provider_error` | Telegram returned a server error or an unreadable answer | Yes |
| `token_invalid` | Telegram rejected the Bot Token | No |
| `chat_not_found` | The group chat ID does not exist for this bot | No |
| `bot_forbidden` | The bot is not in the group or was removed | No |
| `bad_request` | Telegram rejected the message for another reason | No |
| `telegram_disabled` | The global switch was turned off before the message was sent | No |
| `not_configured` | The configuration was missing when the message was due | No |
| `token_unreadable` | The stored token could not be decrypted with the current key | No |

### 7.4 Sending

- Event messages are queued in `notification_deliveries` only when the configuration exists, the global switch is on, and the category is routed to Telegram. Device events are not ingested yet, so today only test messages appear in the history.
- A worker in the API process sends due messages every 5 seconds, one at a time and at least 3 seconds apart. A queued message survives an API restart.
- Retries: the first attempt plus up to 3 retries, after 5 seconds, 30 seconds, and 2 minutes, for the retryable codes above. After that the message is `failed`. Delivery is best effort: a message is not guaranteed to arrive.
- Messages are plain English text (decided 7 Nov 2026):
  - Test: `✅ SmartSafe test message` and `Telegram notifications are working.`
  - Event: `🚨 SmartSafe · <category label>`, an optional short detail line, and the time in WIB, such as `7 Nov 2026, 14:32 WIB`.
  - Messages never contain secrets or full RFID identifiers. Today they contain no photos; on 25 Nov 2026 the owner decided that alarm photos will be sent by the server with `sendPhoto` once evidence ingestion exists (`device-communication.md` section 6).

## 8. Device connection and status operations (PROPOSAL / TBD)

The Settings / Device Connection UI and handoff are available in [`docs/design/handoffs/settings-device-connection-design-handoff.md`](../design/handoffs/settings-device-connection-design-handoff.md), Figma node `65:1823`. The page registers one logical SmartSafe, shows two board components, manages each board's Device Key (Master only), displays device/data-flow health checks, and provides the Master-only Safe PIN section. **The actual device endpoint list, payloads, and schema are not approved yet.**

Possible operations to define after the device transport/auth model and open decisions are settled:

- Register one logical SmartSafe and associate its ESP32 Controller and ESP32-CAM component identities.
- Read registration status, per-component Device Status, last heartbeat, firmware version, and RSSI without exposing secrets.
- Create, rotate, and revoke a per-board Device Key, returning the raw key only once on successful Create/Rotate.
- Receive/read heartbeat and last-seen information.
- Read or update the Safe PIN configuration/version through the approved device configuration flow.

Do not define a Test Connection or Test Sensor operation for this page. The server cannot reach a board: communication is initiated by the device.

Decided on 25 Nov 2026 (`device-communication.md`): HTTPS from each board with a per-board token, heartbeat every 30 s, Offline after 90 s, and UART between the boards. The page content was decided on 29 Nov 2026 and the Figma handoff was completed on 30 Nov 2026. The storage, Device ID format, Active rule, and password confirmation on Create, Rotate, and Revoke were decided on 30 Nov 2026 (`device-communication.md` section 4.3, `database.md` section 2.3). Still open: route shapes and payload fields. Do not implement final routes until those are agreed.

## 9. Evidence metadata and image upload (PROPOSAL / TBD)

Decided on 25 Nov 2026 (`device-communication.md` section 6): ESP32-CAM uploads 2–3 JPEG photos per alarm directly to the API with its own device token and the alarm reason; files are stored privately on the VPS for 90 days; Master and Member can view them, only the Master can delete. The questions below that these decisions do not answer are still open.

The evidence UI needs metadata such as evidence ID, related event ID where known, capture time, trigger type, source camera, upload status, and a storage reference.

Still open:

- How the API serves files to the web and mobile apps: short-lived signed URLs or an authorized proxy route.
- How an upload failure is reported (the camera must tell the server so `camera.upload_failed` can be raised).
- The route shape and payload fields of the upload.

Requirement: validate the file content against the supplied MIME type and filename; never trust the upload metadata alone.

Do not expose the photo directory or return storage credentials to the browser as a workaround.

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
