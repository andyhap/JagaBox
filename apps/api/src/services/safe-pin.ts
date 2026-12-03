import type { PrismaClient, SafePinAlgorithm } from '../generated/prisma/client'
import { recordAudit } from '../lib/audit'
import { ApiError } from '../lib/errors'
import { createPinVerifier, openPinVerifier, safePinStatus, sealPinVerifier } from '../lib/safe-pin'
import type { SafePinStatus } from '../lib/safe-pin'
import type { SecretBox } from '../lib/secret-box'
import { ACTIVE_SAFE, notRegistered } from './device-registry'

// Safe PIN sync (docs/system-design/device-communication.md, section 4.2): the Master saves
// the PIN, the config version goes up, and the ESP32 Controller fetches the new verifier.

/**
 * Stores a new verifier with a new salt and the next config version (1 for the first PIN).
 * The audit entry records only the version, never the PIN, salt, or hash.
 */
export async function setSafePin(
  db: PrismaClient,
  box: SecretBox,
  masterId: string,
  pin: string,
  now = new Date(),
): Promise<{ safe_pin: SafePinStatus }> {
  const sealed = { verifierCiphertext: sealPinVerifier(box, createPinVerifier(pin)), verifierKeyId: box.keyId }

  return db.$transaction(async (tx) => {
    const safe = await tx.smartSafe.findFirst({ where: ACTIVE_SAFE, select: { id: true } })
    if (!safe) throw notRegistered()

    // One INSERT ... ON CONFLICT DO UPDATE on the primary key, so parallel saves queue on the
    // row and each gets its own version.
    const saved = await tx.safePin.upsert({
      where: { smartSafeId: safe.id },
      create: { smartSafeId: safe.id, configVersion: 1, mode: 'custom', ...sealed, setByUserId: masterId, setAt: now },
      update: {
        configVersion: { increment: 1 },
        algorithm: 'sha256',
        mode: 'custom',
        ...sealed,
        setByUserId: masterId,
        setAt: now,
      },
      select: { configVersion: true, setAt: true, mode: true },
    })
    await recordAudit(tx, {
      action: 'device.safe_pin_set',
      actorUserId: masterId,
      targetUserId: masterId,
      metadata: { config_version: saved.configVersion },
    })
    const controller = await tx.deviceComponent.findFirst({
      where: { smartSafeId: safe.id, kind: 'esp32' },
      select: { appliedConfigVersion: true, configAppliedAt: true },
    })
    return { safe_pin: safePinStatus(saved, controller) }
  })
}

export type DeviceConfig = {
  /** 0 while no PIN was ever saved; the firmware's default PIN stays in use. */
  config_version: number
  /**
   * JB-013. `firmware_default`: use the firmware PIN (never saved, or reset by the Master, with a
   * new version). `custom`: use `safe_pin`. Firmware falls back to its own PIN only on an explicit
   * `firmware_default`, never on an error or a missing field.
   */
  pin_mode: 'custom' | 'firmware_default'
  safe_pin: null | { algorithm: SafePinAlgorithm; salt: string; hash: string }
}

const configUnavailable = () => new ApiError(503, 'config_unavailable', 'The configuration is not available.')

/** The ESP32 Controller's own config. Unreadable when NOTIFICATION_SECRET_KEY changed since the save. */
export async function readDeviceConfig(db: PrismaClient, box: SecretBox, smartSafeId: string): Promise<DeviceConfig> {
  const pin = await db.safePin.findUnique({
    where: { smartSafeId },
    select: { configVersion: true, algorithm: true, mode: true, verifierCiphertext: true, verifierKeyId: true },
  })
  if (!pin) return { config_version: 0, pin_mode: 'firmware_default', safe_pin: null }
  if (pin.mode === 'firmware_default') {
    return { config_version: pin.configVersion, pin_mode: 'firmware_default', safe_pin: null }
  }

  const verifier = openPinVerifier(box, pin)
  if (!verifier) {
    console.error('The safe PIN cannot be opened with the current NOTIFICATION_SECRET_KEY. Save the PIN again.')
    throw configUnavailable()
  }
  return { config_version: pin.configVersion, pin_mode: 'custom', safe_pin: { algorithm: pin.algorithm, ...verifier } }
}

const nothingToReset = () =>
  new ApiError(409, 'safe_pin_not_set', 'No PIN set from the web to reset. The safe already uses its firmware PIN.')

/**
 * JB-013: back to the firmware PIN. Drops the verifier, bumps the config version, and audits
 * the new version. Only after a PIN was set from the web and while it is still in use.
 */
export async function resetSafePin(
  db: PrismaClient,
  masterId: string,
  now = new Date(),
): Promise<{ safe_pin: SafePinStatus }> {
  return db.$transaction(async (tx) => {
    const safe = await tx.smartSafe.findFirst({ where: ACTIVE_SAFE, select: { id: true } })
    if (!safe) throw notRegistered()

    // Only a custom PIN is reset; the update and its check run as one statement.
    const { count } = await tx.safePin.updateMany({
      where: { smartSafeId: safe.id, mode: 'custom' },
      data: {
        configVersion: { increment: 1 },
        mode: 'firmware_default',
        verifierCiphertext: null,
        verifierKeyId: null,
        setByUserId: masterId,
        setAt: now,
      },
    })
    if (count === 0) throw nothingToReset()

    const saved = await tx.safePin.findUniqueOrThrow({
      where: { smartSafeId: safe.id },
      select: { configVersion: true, setAt: true, mode: true },
    })
    await recordAudit(tx, {
      action: 'device.safe_pin_reset',
      actorUserId: masterId,
      targetUserId: masterId,
      metadata: { config_version: saved.configVersion },
    })
    const controller = await tx.deviceComponent.findFirst({
      where: { smartSafeId: safe.id, kind: 'esp32' },
      select: { appliedConfigVersion: true, configAppliedAt: true },
    })
    return { safe_pin: safePinStatus(saved, controller) }
  })
}
