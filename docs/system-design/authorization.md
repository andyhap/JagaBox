# Authorization Design — SmartSafe / JagaBox

## Status

The following account rules are **CONFIRMED**:

- Exactly one Master account per SmartSafe installation/workspace.
- Master creates Member accounts using temporary passwords.
- Member must change the temporary password at first login.
- Member permissions are read-only.
- Member removal is soft delete / deactivate.
- The sole Master cannot be removed through account management.

Also confirmed on 1 Nov 2026:

- The first Master is created by a one-time protected CLI command.
- Email is unique among active accounts. A deactivated account's email can be used again.
- The server generates each temporary password and shows it once to the Master. It expires after 24 hours.
- Member can change their own password at any time, but cannot edit their name or email.
- Email is read-only for every role until an email verification flow exists.

Also decided on 25 Nov 2026 (details in [`device-communication.md`](./device-communication.md)); the device token and registration rules are implemented through the Device Connection API (ticket JB-002, 30 Nov 2026, [`api-contracts.md`](./api-contracts.md) sections 4 and 8), and so is setting the safe PIN (ticket JB-006, 1 Dec 2026, `api-contracts.md` section 8.4), with the web screen in JB-011 (1 Dec 2026); the rest is not implemented yet:

- The Master sets the safe PIN, registers and revokes device tokens, and deletes evidence photos.
- The Member can view evidence photos (read-only).
- On Settings / Device Connection (decided 29 Nov 2026, `device-communication.md` section 4.3; Figma handoff: [`settings-device-connection-design-handoff.md`](../design/handoffs/settings-device-connection-design-handoff.md)), the Member sees the device status only: Registered Devices, Device Components, and Device Diagnostics. Device Provisioning/Device Keys and Safe PIN are Master only. Creating, rotating, or revoking a Device Key asks for the Master's password again (Create added 30 Nov 2026); registering the SmartSafe asks for no password but is Master only and audited. Deregistering it asks for the password and the Device ID typed again (JB-014, 3 Dec 2026). Saving the safe PIN also asks for the Master's password again (decided 1 Dec 2026), with the same limit of 5 wrong passwords per 15 minutes as the Device Key actions. The API enforces this: a Member can read the status, but the response leaves out the Device Key state and the Safe PIN status entirely, and every Register, Device Key, or Safe PIN action returns `403`. A Member still sees the `pin_in_sync` diagnostics fact. The web screen (`/settings/device-connection`, ticket JB-011, 1 Dec 2026) hides the Device Provisioning and Safe PIN sections from a Member; that is a usability choice, and the API enforces the split.
- Device tokens cannot call user routes, and user sessions cannot call device routes (implemented in the session guard and the device guard, JB-002). Only the ESP32 Controller's token can read the Safe PIN data (`GET /api/v1/device/config`); the ESP32-CAM's token gets `403` (JB-006).

Any future permission expansion remains TBD.

## 1. Authorization principles

- The Bun + Elysia backend is the trusted authorization boundary.
- Frontend visibility/disabled states are usability controls only, never security controls.
- Determine actor identity and role from the validated server-side session, not request-body fields or client state.
- Scope every operation to the SmartSafe installation/workspace.
- Deny by default when role, ownership, target, or account status is unclear.
- Never accept a client-provided role as authority to create or elevate an account.

## 2. Roles

### Master

- Read own profile and update own name. Email stays read-only until a verification flow exists.
- Change own password.
- View account list.
- Create Member accounts with temporary passwords.
- Deactivate Member accounts using soft delete.
- Cannot remove/deactivate the sole Master through member-management operations.
- Register the SmartSafe and create, rotate, and revoke Device Keys (decided 25–30 Nov 2026, implemented in JB-002). Set the safe PIN, with the password asked again (decided 25 Nov and 1 Dec 2026, implemented in the API in JB-006). Delete evidence photos (decided 25 Nov 2026, implemented in the API in JB-018: `DELETE /api/v1/smartsafe/evidence/{id}`, audited as `evidence.deleted`).
- Manage Settings / Notifications (Telegram configuration, test message, routing). Decided by the project owner on 7 Nov 2026. The notification API enforces this (implemented); the web hides these controls from a Member only as a usability choice.

### Member

- Read-only access to the application data allowed by the product.
- Cannot create, update, or deactivate accounts.
- Cannot change roles or permissions.
- Read own profile, change own password at any time, and sign out.
- Cannot edit own name or email unless a later decision explicitly permits it.
- View evidence photos, read-only (decided 25 Nov 2026, implemented in the API in JB-018). A Member also reads the Dashboard, Monitoring, and Alerts & Events data (`/api/v1/smartsafe/*`).
- Read the Telegram delivery history (time, event category, delivery status, short error code) on Settings / Notifications. The Member cannot see or change the Telegram configuration or routing and cannot send a test message. The history must never carry the Bot Token, the Telegram chat ID, message bodies, or raw provider errors; the Telegram API URL contains the Bot Token, so errors are reduced to a short code before they are stored. Trial decision, 7 Nov 2026.

The meaning of “read-only” applies to product data and account-management capabilities. Authentication necessities such as completing mandatory first-login password change must still be supported as narrowly scoped flows.

## 3. Account lifecycle

### Master bootstrap

- Do not expose public Master registration.
- Use a one-time protected CLI provisioning command, run on the server by the project owner.
- Ensure exactly one Master per installation/workspace.
- Bootstrap operation must be idempotent or safely reject attempts to create a second Master.

### Member creation

- Authenticated Master submits the required Member details.
- Backend validates input and enforces email uniqueness among active accounts.
- Backend assigns role `member`; ignore/reject client attempts to submit `master`.
- Backend creates a temporary password using a cryptographically secure generator.
- Store only the password hash.
- Set `must_change_password = true` and an expiry 24 hours after creation.
- Return the temporary password once in the create response so the Master can copy it and hand it to the Member. Never log it or expose it again.
- The Member must change the temporary password before normal app access.

### Member deactivation

- Only Master can deactivate a Member.
- Reject requests targeting the Master, the actor if that actor is Master, invalid targets, and already-deactivated accounts as appropriate.
- Use a transaction to mark the Member inactive/soft-deleted and revoke all sessions belonging to that account.
- Preserve required historical records and ownership references.
- Deactivated accounts cannot authenticate.
- Hard deletion is not the normal Member removal operation.
- Deactivated accounts are kept with no scheduled cleanup, by decision of the project owner on 2 Nov 2026. If a retention period is added later, the planned approach is to anonymize the row rather than delete it, so history stays intact.
- The email of a deactivated account can be used again. This creates a new account with a new ID and carries over nothing from the old one.

## 4. API authorization matrix

| Operation | Master | Member | Unauthenticated |
|---|---:|---:|---:|
| Read own profile | Allow | Allow | Deny |
| Update own name | Allow | Deny | Deny |
| Update own email | Deny until verification exists | Deny | Deny |
| Change own password | Allow | Allow | Deny |
| List accounts | Allow | Deny unless later explicitly approved | Deny |
| Create Member | Allow | Deny | Deny |
| Deactivate Member | Allow, subject to target checks | Deny | Deny |
| Create Master via public API | Deny | Deny | Deny |
| Read protected SmartSafe data | Allow | Allow read-only | Deny |
| Mutate SmartSafe settings | Allow only for approved capabilities | Deny by read-only default | Deny |
| Read or change notification settings (Telegram configuration, routing) or send a test message | Allow | Deny | Deny |
| Read notification delivery history (safe status fields only) | Allow | Allow | Deny |
| Set the safe PIN (decided 25 Nov 2026; the password is asked again, 1 Dec 2026; implemented in the API in JB-006) | Allow | Deny | Deny |
| View the Safe PIN status (not set, waiting, applied) | Allow | Deny | Deny |
| View device status on Settings / Device Connection (decided 29 Nov 2026, implemented in JB-002; a Member's response has no Device Key state) | Allow | Allow | Deny |
| View the Device Key state (configured, created time) | Allow | Deny | Deny |
| Register the SmartSafe (no password, audited; implemented in JB-002) | Allow | Deny | Deny |
| Deregister the SmartSafe (password and Device ID asked again, audited; JB-014, 3 Dec 2026) | Allow | Deny | Deny |
| Create, rotate, or revoke a Device Key (decided 25 Nov 2026; the password is asked again, 29–30 Nov 2026; implemented in JB-002) | Allow | Deny | Deny |
| View the dashboard data: overview, telemetry, trend, events (JB-018) | Allow | Allow | Deny |
| View evidence photos and their files (decided 25 Nov 2026, implemented in the API in JB-018) | Allow | Allow | Deny |
| Delete an evidence photo (decided 25 Nov 2026, implemented in the API in JB-018; permanent, audited) | Allow | Deny | Deny |

Device routes (`/api/v1/device/*`) accept only a valid device token and write or read only that device's own data. A device token is rejected on every user route, and a user session is rejected on every device route (both `401`). A route meant for one board can refuse the other board with `403` (`api-contracts.md` section 4); for example only the ESP32 Controller can read the Safe PIN data. The device guard is `apps/api/src/lib/device-guard.ts`.

The account profile screenshot shows a self-profile editing UI for the Master. For a Member, the web client shows the name and email as read-only, hides `Save profile`, and hides Manage accounts. The backend still denies these operations.

## 5. Required backend checks

For every account-management operation (steps 1 to 4 are enforced by `apps/api/src/lib/session-guard.ts`):

1. Authenticate the session.
2. Load the current user from trusted server-side identity.
3. Confirm user is active and not deleted.
4. Confirm role is `master`.
5. Load target account within the same SmartSafe/workspace.
6. Confirm target is a Member and is not the Master.
7. Validate operation and lifecycle state.
8. Apply change transactionally.
9. Revoke target sessions on deactivation.
10. Write a safe audit record in the same transaction (`account_audit_logs`, [`database.md`](./database.md) section 2.1.2).

## 6. Open decisions

- Email-change verification flow.
- Whether a deactivated Member can be reactivated.
- Whether Member read-only access includes all dashboard data or a restricted subset.
- Who may read the account audit log, and whether sign-in attempts are recorded. The schema and the recorded actions are implemented ([`database.md`](./database.md) section 2.1.2).
