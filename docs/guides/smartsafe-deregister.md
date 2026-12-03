# Deregistering the SmartSafe: what it does and when to use it

**Decided 3 Dec 2026:** JagaBox stays **one SmartSafe per installation**, with one Master account. Running several active safes at once, or several households on one server, is not planned.

Technical details: `docs/system-design/api-contracts.md` section 8.5, `database.md` section 2.3, and ticket JB-014.

## 1. What deregistering does

Deregistering **ends the registration of the current SmartSafe**, so the installation can serve a replacement safe with a new Device ID.

When the Master presses **Deregister** (Settings → Device connection → Registered Devices) and types the Device ID and their password:

| What happens | Result |
|---|---|
| Every Device Key is revoked | Both boards (ESP32 Controller and ESP32-CAM) are refused by the server at once (`401`) until they are flashed with new keys |
| Registration | The page goes back to "No SmartSafe registered yet" |
| History | Events, telemetry, and photos are **not deleted**; they stay in Alerts & Events, Camera & Evidence, and the Monitoring trend |
| Live values and diagnostics | Empty until the new SmartSafe sends data |
| Safe PIN | The old web PIN stays with the old SmartSafe. The new one starts on the firmware's default PIN |
| Next Register | A new Device ID (`JB-SAFE-0002`, then `0003`, and so on). An old number is never reused |
| Record | Audit entry `device.smartsafe_deregistered`. No Telegram message |

Deregistering **cannot be undone**. The old SmartSafe cannot be activated again under its old Device ID.

## 2. When to deregister, and when not to

| Situation | The right step | Deregister? |
|---|---|---|
| One board is broken or replaced (for example a new ESP32-CAM) | Device Provisioning: **Revoke** the old board's key, **Create** a new one, flash the new board | No. The Device ID, PIN, and history stay |
| A key leaked or was shared by mistake | **Rotate** that board's key and flash it again | No |
| The whole safe is replaced by a new unit | **Deregister** → **Register** → create keys for both boards → flash → set the PIN | Yes |
| The same safe moves to another place | Change the Wi-Fi in `secrets.h` and flash again | No |
| The safe is no longer used | **Deregister** only, without registering again | Yes |

## 3. Adding a safe

**A second safe in the same installation is not supported.** While a SmartSafe is registered, the Register button is not shown, and the API refuses Register with `409 already_registered`.

| Need | How |
|---|---|
| Replace the old safe with a new one | Deregister the old one, then Register the new one (section 2) |
| Another person or household wants their own safe | Set up a **separate installation**: its own deployment (VPS or containers, database, and domain) with its own Master account. Device IDs there start at `JB-SAFE-0001`; this does not clash because the data is fully separate |
| One person wants two safes active at once | Not supported. Two separate installations are the workaround |

## 4. Replacing the safe, step by step

1. Settings → Device connection → **Deregister**. Type the Device ID and the Master password.
2. Press **Register** to get a new Device ID, for example `JB-SAFE-0002`.
3. In Device Provisioning, **Create** a key for the ESP32 Controller and for the ESP32-CAM. Copy each one; it is shown only once.
4. Paste each key into that board's `secrets.h` and flash it.
5. Wait until both boards are **Online** in Device Components.
6. Set a new **safe PIN** if the firmware's default PIN should not be used.

## 5. Known limits

- The old and new safes' history is shown together. Rows from a deregistered safe carry its Device ID, for example `JB-SAFE-0001 (old safe)`; rows of the registered safe carry no label.
- Old boards that are still powered keep trying to send data and are refused. Switch them off or flash them again.
