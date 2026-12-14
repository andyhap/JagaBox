# Authorization

Who can do what in a JagaBox installation, and where the server enforces it. Authentication (sign-in, sessions, passwords) is in [`authentication.md`](./authentication.md).

## 1. Principles

- The Bun + Elysia API is the trusted authorization boundary.
- Hidden or disabled controls in the web and mobile apps are a usability choice, never a security control. The API enforces every rule below.
- The actor's identity and role come from the validated server-side session, never from a request body or client state.
- Every operation is scoped to the one SmartSafe installation.
- Deny by default when the role, target, or account status is unclear.
- A client-provided role is never accepted as authority to create or elevate an account.

## 2. Account rules

- Exactly one Master account per installation. There is no public Master registration: the first Master is created on the server with a one-time CLI command (`bun run master:create`), which refuses to create a second one.
- The Master creates Member accounts. The server generates each temporary password and shows it to the Master once; it expires after 24 hours, and the Member must change it at first sign-in.
- Email is unique among active accounts. The email of a deactivated account can be used again; that creates a new account with a new ID and carries over nothing.
- Email is read-only for every role, because there is no email verification flow.
- Members are read-only. A Member can change their own password at any time, but cannot edit their name or email.
- Removing a Member is a soft delete (deactivation). The sole Master cannot be removed through account management. Deactivated accounts are kept with no scheduled cleanup.

## 3. Roles

### Master

- Read their own profile and change their own name and password.
- List accounts, create Members, and deactivate Members.
- Manage Settings / Notifications: Telegram configuration, test message, and routing.
- Register and deregister the SmartSafe, and create, rotate, and revoke Device Keys.
- Set the safe PIN or reset it to the firmware default.
- Delete evidence photos (`DELETE /api/v1/smartsafe/evidence/{id}`, audited as `evidence.deleted`).
- Everything a Member can read.

### Member

- Read their own profile, change their own password, and sign out.
- Read the Dashboard, Monitoring, Alerts & Events, and Camera & Evidence data (`/api/v1/smartsafe/*`), including the photo files.
- Read the Telegram delivery history (time, category, status, short error code). The history never carries the Bot Token, the chat ID, message bodies, or raw provider errors.
- Read the device status on Settings / Device Connection: Registered Devices, Device Components, and Device Diagnostics, including the `pin_in_sync` fact. The response leaves out the Device Key state and the Safe PIN status.

"Read-only" covers product data and account management. Flows that sign-in needs, such as the mandatory first-login password change, still work for a Member.

### Password asked again

These Master actions ask for the Master's password in the request, with a limit of 5 wrong passwords per 15 minutes:

- Create, rotate, or revoke a Device Key.
- Save the safe PIN or reset it to the firmware default.
- Deregister the SmartSafe (also asks for the Device ID typed again).

Registering the SmartSafe asks for no password, but is Master only and audited.

## 4. Permission matrix

| Operation | Master | Member | Signed out |
|---|:---:|:---:|:---:|
| Read own profile | Allow | Allow | Deny |
| Update own name | Allow | Deny | Deny |
| Update own email | Deny | Deny | Deny |
| Change own password | Allow | Allow | Deny |
| List accounts | Allow | Deny | Deny |
| Create a Member | Allow | Deny | Deny |
| Deactivate a Member | Allow, with target checks | Deny | Deny |
| Create a Master through the API | Deny | Deny | Deny |
| Read the dashboard data: overview, telemetry, trend, events | Allow | Allow | Deny |
| View evidence photos and their files | Allow | Allow | Deny |
| Delete an evidence photo (permanent, audited) | Allow | Deny | Deny |
| Read or change notification settings, or send a test message | Allow | Deny | Deny |
| Read the notification delivery history | Allow | Allow | Deny |
| View the device status on Settings / Device Connection | Allow | Allow | Deny |
| View the Device Key state (configured, created time) | Allow | Deny | Deny |
| Register the SmartSafe (audited) | Allow | Deny | Deny |
| Deregister the SmartSafe (password and Device ID, audited) | Allow | Deny | Deny |
| Create, rotate, or revoke a Device Key (password, audited) | Allow | Deny | Deny |
| Set or reset the safe PIN (password, audited) | Allow | Deny | Deny |
| View the Safe PIN status (not set, waiting, applied) | Allow | Deny | Deny |

A Member who calls a Master-only route gets `403`.

## 5. Device routes

- Routes under `/api/v1/device/*` accept only a valid device token (`apps/api/src/lib/device-guard.ts`) and read or write only that board's own data.
- A device token is refused on every user route, and a user session is refused on every device route (both `401`).
- A route meant for one board refuses the other with `403`. For example, only the ESP32 Controller can read the Safe PIN data (`GET /api/v1/device/config`), and only the ESP32-CAM can upload photos.

## 6. Account lifecycle

### Creating a Member

1. The signed-in Master sends the Member's name and email.
2. The API validates the input and checks that the email is unique among active accounts.
3. The API assigns the role `member` and refuses any attempt to submit `master`.
4. The API generates a temporary password with a cryptographically secure generator and stores only its hash, with `must_change_password = true` and a 24-hour expiry.
5. The create response returns the temporary password once, so the Master can hand it over. It is never logged or shown again.

### Deactivating a Member

- Only the Master can deactivate a Member. The API refuses the Master as a target, invalid targets, and accounts that are already deactivated.
- One transaction marks the account deactivated and revokes all of its sessions.
- A deactivated account cannot sign in. Its history and references stay.

## 7. Server checks for account management

Steps 1 to 4 are enforced by `apps/api/src/lib/session-guard.ts`.

1. Authenticate the session.
2. Load the current user from the server-side identity.
3. Confirm the user is active.
4. Confirm the role is `master`.
5. Load the target account.
6. Confirm the target is a Member, not the Master.
7. Validate the operation against the account's state.
8. Apply the change in a transaction.
9. Revoke the target's sessions on deactivation.
10. Write an audit record in the same transaction (`account_audit_logs`, [`database.md`](./database.md) section 2.1.2).

## 8. Not supported

- Changing an email address, because there is no email verification flow.
- Reactivating a deactivated Member. Create a new account with the same email instead.
- Roles other than Master and Member, or a Member with partial write access.
- Reading the account audit log from the apps. The log is written, but no route serves it.
