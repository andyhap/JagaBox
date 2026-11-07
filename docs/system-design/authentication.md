# Authentication Design — SmartSafe / JagaBox

## Status

**CONFIRMED and implemented:** PostgreSQL accessed through Prisma, Bun + Elysia backend, hybrid Web/Mobile authentication, server-side sessions, opaque random session tokens, session lifetime, multi-device sessions, password policy, cookie and CSRF approach, the first-login flow, and the password recovery flow. The Expo mobile client in `apps/mobile/` uses these flows: sign-in, the temporary-password change (section 5.2), password recovery, sign-out, and an optional biometric lock (section 2.3). Decisions from 1 and 2 Nov 2026 are recorded in the sections below.

**TBD:** token rotation. Session tokens are not rotated unless a later decision adds it.

## 1. Goals

- One identity system for the React + Vite web client and the Expo (React Native) mobile client.
- No WebView requirement for mobile; React Native uses native UI and the same API.
- Server-side revocation and logout.
- Least-privilege credential handling.
- Avoid storing raw session tokens in the database.

## 2. Client authentication transports

### 2.1 Web

1. Client sends credentials to the API over HTTPS.
2. Backend verifies the password and creates a session.
3. Backend sends the opaque session token in a cookie configured with:
   - `HttpOnly`.
   - `Secure` in production.
   - `SameSite=Lax`.
   - Host-only scope (no `Domain` attribute) and `Path=/api`.
4. Browser sends the cookie automatically to matching API requests.
5. JavaScript cannot read an HttpOnly cookie.
6. State-changing cookie-authenticated requests require a session-bound CSRF token in a request header. The header is `X-CSRF-Token`. Bearer-authenticated requests do not use it.
7. Web and API share one origin (`/` for the web, `/api` for the API), so the web client needs no CORS. If CORS is ever added, restrict it to explicit trusted origins. Local development uses the Vite dev-server proxy to keep the same origin.

Do not store web session credentials in localStorage or sessionStorage.

### 2.2 Mobile (Expo (React Native))

1. Client sends credentials over HTTPS.
2. Backend verifies the password and creates a server-side session.
3. Backend returns the opaque token in the login response body.
4. Mobile stores the token using platform secure storage backed by Android Keystore / iOS Keychain, such as `expo-secure-store`.
5. Protected requests include `Authorization: Bearer <opaque-token>`.
6. Logout revokes the session server-side and clears the local secure-storage value.
7. The app sends requests with `credentials: "omit"`, so it neither sends nor keeps cookies. The API sets no cookie for `android` or `ios` logins.

Do not store the session token in ordinary AsyncStorage, embed it in a URL, or write it to logs. The app must not assume that Bearer tokens are JWTs.

### 2.3 Mobile biometric lock

Added on request in the mobile app (4 Nov 2026) and narrowed by the project owner (5 Nov 2026). It is a convenience on the phone, not a second way to authenticate to the server: the server only ever sees a normal password login or a saved session token.

**Decision recorded by the project owner (5 Nov 2026):** a fingerprint or face only resumes a session that is still signed in. After a sign out, the password is the only way back in. No password is stored on the phone. This replaces the 4 Nov version, which saved the email and password behind the fingerprint so the sign-in screen could sign in again after a sign out.

- **What is stored:** only a marker in `expo-secure-store` holding the email of the account that turned it on. The session token is stored as in section 2.2. An older build's saved email and password are deleted when the app starts.
- **Opt-in:** offered after a password sign-in while it is off for that email, or turned on in Settings > Account security > "Biometric lock". Settings first asks for the password and checks it with a fresh sign-in, so someone holding an open phone cannot turn it on for themselves. Turning it on asks for the fingerprint or face once. A temporary password is never followed by the offer; it comes after the user replaces it (section 5.2).
- **App start:** with it on and a saved session, the app shows a lock screen and sends nothing to the API until the phone confirms the user. A retry after an unreachable API does not ask again in the same run. "Use password instead" ends the session.
- **Sign-in screen:** password and Forgot password only. There is no fingerprint sign-in.
- **Sign out:** the setting stays, but there is no session left to resume. After the next password sign-in with the same email, the lock applies again. A sign-in with a different email turns it off, so one account's setting never applies to another.
- **Biometrics only:** the prompt does not accept the phone's PIN or pattern. Every screen that asks for a fingerprint or face also offers the account password, so nobody is locked out.
- **Removed when:** the user turns it off, a different email signs in, or the phone has no biometrics enrolled any more.
- **Fail closed:** if the marker cannot be read, the app locks instead of skipping the check.
- **Limits:** needs a real device; an emulator does not enforce the check. A newly enrolled fingerprint is accepted like the existing ones, because the phone's prompt does not tell them apart.
- **Server:** unchanged. It does not know whether a client uses biometrics, and the session rules in section 3 still apply.

The app asks once at start. It does not lock again when it returns from the background. Whether to add that is an open decision (section 9).

## 3. Shared session authority

`sessions` fields:

- `id` UUID.
- `user_id` FK.
- `token_hash`.
- `client_type` (`web`, `android`, `ios`).
- Optional safe `device_name`.
- `created_at`, `last_activity_at`, `expires_at`, `revoked_at`.

For each protected request:

1. Extract the credential from the approved transport.
2. Hash the presented opaque token (see section 4.1).
3. Find the matching session.
4. Reject missing, expired, revoked, or malformed sessions.
5. Confirm the owning user is active and not soft-deleted.
6. Attach trusted user/session identity to the request context.
7. Apply authorization for the requested operation.

Store only token hashes. Use a cryptographically secure random generator for token creation. Do not invent cryptographic primitives.

## 4. Login and logout

Routes:

- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`

The login request body carries `client_type` with the value `web`, `android`, or `ios`. An omitted value means `web`. This field only selects how the credential is delivered and grants no authority.

The login response must differ by client transport only where necessary: web sets the HttpOnly cookie; mobile receives the opaque token in the response body. Both should expose the same safe user identity fields and session metadata.

`GET /api/v1/auth/me` returns session state: identity, role, and `must_change_password`. `GET /api/v1/profile` returns the data used by the Settings form.

Logout must revoke the current session in PostgreSQL. A client-only logout is insufficient. The web client also expires/clears its cookie; mobile deletes its secure-storage token.

### 4.1 Implemented token and login protection

These routes are implemented in `apps/api/src/routes/auth.ts`. The response contract is in `api-contracts.md` section 5.3.

- **Session token:** 32 random bytes, encoded as base64url. The database stores its SHA-256 digest, which is sufficient because the input is high-entropy random data.
- **CSRF token:** HMAC-SHA256 keyed by the raw session token, over a fixed label. It needs no storage, and a leaked `sessions` table reveals no CSRF token.
- **Login content type:** only `application/json` is accepted, because a cross-site page cannot send it without a preflight. This blocks login CSRF.
- **Timing:** when the account does not exist, the password is verified against a decoy hash so response time does not reveal registered emails.
- **Temporary password:** a `must_change_password` account without an unexpired `temp_password_expires_at` fails with the generic login error.

| Login rate limit | Value |
|---|---|
| Same email from the same IP | 5 attempts per 15 minutes |
| Same IP across all emails | 20 attempts per 15 minutes |
| Successful login | Returns its attempt to both counters |

Attempts count whether or not the email is registered, so a `429` does not reveal account existence. The limit pairs email with IP so that someone else cannot lock an account from another network. The trade-off is that a guessing attack spread across many IPs is limited only by the per-IP counter and the 12-character password minimum.

Counters live in the API process, which fits the single process on the VPS, and a restart clears them. Behind the reverse proxy, set `TRUSTED_PROXY_IP_HEADER` to the header that the proxy overwrites. Otherwise every client shares the proxy's address and one bucket.

## 5. Password handling

- Hash passwords using Argon2id with a maintained implementation and reviewed parameters. The API uses `Bun.password` because it runs on Bun.
- Never store or log plaintext passwords.
- Verify current password for authenticated password change.
- User-chosen passwords have a minimum length of 12 characters and a maximum of 128 as an input bound. The web client uses the same limits.
- Full names have a maximum length of 100 characters after trimming.
- Newly provisioned Member accounts set `must_change_password = true`.
- Temporary passwords expire 24 hours after creation. An expired temporary password fails with the same generic login error. The Master then deactivates the account and creates it again, because a separate reissue action is out of scope.
- Member must complete password change before normal protected application use. Only the minimal endpoints needed to complete that flow may be available while the flag is set: read session state, change password, and logout.
- A successful password change revokes all other sessions of that user. The current session stays active.
- A new password must differ from the current one, so a temporary password cannot be kept.
- Password changes allow 5 attempts per user per 15 minutes, so a stolen session cannot guess the current password. A successful change returns its attempt.
- A session can outlive its temporary password. After the 24 hours, the change fails with `403` and the Master has to recreate the account.

### 5.1 First-login password change on the web

1. Member signs in with the temporary password at `/login`.
2. The backend creates a session and reports `must_change_password = true`.
3. The web client stays on `/login` and shows a required overlay that cannot be dismissed. It contains temporary password, new password, and confirmation fields, plus a sign-out action.
4. No protected page or data loads behind the overlay.
5. After the backend confirms the change, the flag is cleared and the client enters the application.

The backend gate is the security boundary; the overlay is only the user interface. This form has no Figma design yet, so it reuses the Settings password modal in a required mode: it cannot be dismissed, and Sign out replaces Cancel.

### 5.2 First-login password change on mobile

Added on 6 Nov 2026. Before that, the app only asked the Member to change the password on the web.

1. Member signs in with the temporary password on the sign-in screen.
2. The app shows a full screen in place of the tabs, on the same backdrop as sign-in. It has temporary password, new password, and confirmation fields, plus Sign out. Nothing else in the app loads.
3. The fields and request are the same as Settings > Change password (`ChangePasswordForm`), with "Temporary password" as the first label.
4. After the backend confirms the change, the flag is cleared and the app opens. Other sessions of the account are revoked; this one stays. If the phone supports it, the biometric lock offer from section 2.3 follows.
5. An expired temporary password shows the server's message, and the user signs out.

## 6. Remember me and session lifetime

The existing web UI contains a Remember me checkbox. It must not be implemented by storing passwords or raw tokens in browser storage.

| Policy | Decision |
|---|---|
| Session without Remember me | 7 days from login |
| Session with Remember me | 30 days from login |
| Idle timeout | None |
| Concurrent sessions | Allowed on multiple devices, with no session limit |

The mobile app has no Remember me checkbox. It always asks for the 30-day session (decided by the project owner, 5 Nov 2026). The biometric lock in section 2.3 guards the app while that session lasts, and after it expires the user signs in with the password again.

## 7. Recovery

Password recovery requires:
- Request code.
- Verify code.
- Reset password with a short-lived, one-time recovery grant issued after the code is verified.
- Enumeration-safe request responses.
- Rate limit, expiry, attempt limit, resend cooldown, one-time use, and challenge invalidation.

Recovery email is sent by Resend through its HTTP API from the backend, so no SMTP port is required on the VPS. `RESEND_API_KEY` stays in server environment configuration only. The sender address is `no-reply@malp.web.id`, on the domain verified in Resend.

| Recovery code policy | Decision |
|---|---|
| Code lifetime | 10 minutes |
| Attempt limit | 5 attempts per code, then the user must request a new code |
| Resend cooldown | 60 seconds |
| Request rate limit | 5 code requests per hour, per email and per IP address |

The rate limit counts every request, whether or not the email is registered, so a `429` does not reveal account existence. Behind the reverse proxy, the client IP is taken only from a header set by that trusted proxy. The code must not be stored/logged in plaintext. Recovery is not complete at code verification alone.

### 7.1 New-password step on the web

1. After the code is verified, the client stays on `/forgot-password` and shows an overlay with new password and confirmation fields.
2. The new password follows the policy in section 5. The client keeps the recovery grant in memory only, never in a URL or browser storage.
3. The client sends the new password and grant to the reset endpoint.
4. The backend updates the password, revokes all sessions of that user, and invalidates the grant and challenge. It does not create a new session.
5. The client redirects to `/login`.

All sessions are revoked, unlike an authenticated password change, because recovery may mean someone else is using the account. This overlay has no Figma design yet, so it follows the existing auth styling.

### 7.2 Implemented behavior

Implemented in `apps/api/src/routes/recovery.ts` and `apps/api/src/services/recovery.ts`. The response contract is in `api-contracts.md` section 5.4.

| Policy | Decision (confirmed by the project owner, 2 Nov 2026) |
|---|---|
| Recovery grant lifetime | 10 minutes, one use |
| Member with a temporary password | Cannot use recovery, including after it expires. The Master recreates the account |
| Name on the request | Must match the account, ignoring case and spacing. A mismatch behaves like an unregistered email |
| Verify attempts per IP | 20 per 15 minutes, on top of 5 attempts per code |

- **No enumeration:** `request-code` looks up the account and sends the email after responding, so its response and timing are the same for every outcome. Rate limits count unregistered emails too. `verify-code` uses one error for a wrong, expired, or exhausted code.
- **Code storage:** the code is stored as an Argon2id hash. A six-digit code has little entropy, so a plain digest would be trivial to reverse.
- **Invalidation:** a new code invalidates earlier ones, so a used-up code cannot be replaced by an older one.
- **Attempt counting:** the attempt is counted atomically in the database, so parallel guesses cannot exceed the limit.
- **Delivery failure:** the response does not change. The API logs only the Resend status, never the address or code.
- **Startup:** the API refuses to start without `RESEND_API_KEY`. The `master:create` command does not need it.
- **Password change:** a normal password change cancels any recovery code or grant that is still valid.

## 8. Required security behavior

- HTTPS in production.
- Explicit CORS allowlist if any cross-origin client is added.
- CSRF protection for cookie-authenticated state-changing requests.
- Rate limiting for login and recovery operations.
- Safe generic authentication errors that do not reveal account existence.
- No token/password/OTP in logs, URLs, analytics, or client-visible errors.
- Revoke sessions for deactivated accounts.
- Test invalid, expired, revoked, and cross-user session cases.

## 9. Open decisions

1. Token rotation strategy.
2. Whether the mobile app locks again after returning from the background, and after how long (section 2.3).
