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
- `DOCUMENTATION-UPDATE.md` (this change manifest)
- `smartsafe-dashboard-handoff/docs/settings-account-design-handoff.md`

## Files updated
- `docs/system-design/architecture.md`
- `docs/system-design/database.md`
- `docs/system-design/api-contracts.md`
- `docs/system-design/data-flow.md`
- `docs/backend.md`
- `CHECKLIST.md`
- `README.md`
- `PROJECT_STRUCTURE.md`
- `smartsafe-dashboard-handoff/README.md`
- `smartsafe-dashboard-handoff/docs/login-design-handoff.md`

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
- Recovery email provider: Resend, called through its HTTP API from the backend, sending from `no-reply@mapl.web.id`.
- Recovery code: 10-minute lifetime, 5 attempts, 60-second resend cooldown.
- Recovery request rate limit: 5 per hour, per email and per IP.
- New-password step: overlay on `/forgot-password`. A completed reset revokes all sessions and returns the user to `/login`.

## Explicitly left unresolved
- PostgreSQL version, backups, domain name, reverse-proxy software, and API process manager.
- Token rotation.
- Recovery grant lifetime and recovery for a Member who still has a temporary password.
- Email-change verification flow and Member reactivation.
- Settings Notifications and Device Connection designs.
- All previously TBD IoT/device/firmware/notification/evidence/deployment decisions.

No application source code or implementation status was changed by this documentation update.
