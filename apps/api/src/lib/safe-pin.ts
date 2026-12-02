import { createHash, randomBytes } from 'node:crypto'
import type { SecretBox } from './secret-box'

// The safe PIN and the verifier the ESP32 Controller checks entries against
// (docs/system-design/device-communication.md, section 4.2). The PIN itself is never stored,
// logged, or returned: only the verifier, sealed with the secret box.

/** The secret-box purpose, so a sealed verifier cannot be opened as a Bot Token or the reverse. */
export const SAFE_PIN_PURPOSE = 'safe-pin-verifier'

/** Exactly 6 digits, each 1 to 4: the safe's buttons B1 to B4. */
export const SAFE_PIN_PATTERN = '^[1-4]{6}$'

const SALT_BYTES = 16
const SEALED_FORM = /^([0-9a-f]{32}):([0-9a-f]{64})$/

export type PinVerifier = {
  /** 16 random bytes in hex, new on every save. */
  salt: string
  /** SHA-256 of the salt bytes followed by the 6 ASCII digits, in hex. */
  hash: string
}

export function isSafePin(value: unknown): value is string {
  return typeof value === 'string' && new RegExp(SAFE_PIN_PATTERN).test(value)
}

/** What the ESP32 computes with mbedtls for an entered PIN and compares with `hash`. */
export function pinVerifierHash(salt: Uint8Array, pin: string): string {
  return createHash('sha256').update(salt).update(Buffer.from(pin, 'ascii')).digest('hex')
}

/** A new random salt each time, so the same PIN never gives the same verifier twice. */
export function createPinVerifier(pin: string, salt: Uint8Array = randomBytes(SALT_BYTES)): PinVerifier {
  if (!isSafePin(pin)) throw new Error('The safe PIN must be 6 digits from 1 to 4.')
  if (salt.length !== SALT_BYTES) throw new Error('The safe PIN salt must be 16 bytes.')
  return { salt: Buffer.from(salt).toString('hex'), hash: pinVerifierHash(salt, pin) }
}

export function sealPinVerifier(box: SecretBox, { salt, hash }: PinVerifier): string {
  return box.seal(`${salt}:${hash}`)
}

/**
 * Undefined when the verifier was sealed with another key (the stored key id differs), for
 * another purpose, or was altered.
 */
export function openPinVerifier(
  box: SecretBox,
  { verifierCiphertext, verifierKeyId }: { verifierCiphertext: string | null; verifierKeyId: string | null },
): PinVerifier | undefined {
  if (verifierCiphertext === null || verifierKeyId !== box.keyId) return undefined
  const match = SEALED_FORM.exec(box.open(verifierCiphertext) ?? '')
  if (!match?.[1] || !match[2]) return undefined
  return { salt: match[1], hash: match[2] }
}

export type SafePinSyncStatus = 'not_set' | 'pending' | 'applied'

export type SafePinMode = 'custom' | 'firmware_default'

export type SafePinStatus = {
  /** `Belum ada PIN baru`, `Menunggu brankas`, or `Sudah diterapkan` on screen. */
  status: SafePinSyncStatus
  /**
   * What the latest save asks the safe to use: a PIN set from the web (`custom`), or the firmware
   * PIN after a reset (`firmware_default`, JB-013). Null while no PIN was ever saved.
   */
  mode: SafePinMode | null
  set_at: string | null
  /** When the ESP32 Controller first reported the current version; null unless applied. */
  applied_at: string | null
}

type SavedPin = { configVersion: number; setAt: Date; mode: SafePinMode } | null
type ControllerState = { appliedConfigVersion: number | null; configAppliedAt: Date | null } | null | undefined

const isApplied = (pin: NonNullable<SavedPin>, controller: ControllerState) =>
  controller?.appliedConfigVersion === pin.configVersion

export function safePinStatus(pin: SavedPin, controller: ControllerState): SafePinStatus {
  if (!pin) return { status: 'not_set', mode: null, set_at: null, applied_at: null }
  const applied = isApplied(pin, controller)
  return {
    status: applied ? 'applied' : 'pending',
    mode: pin.mode,
    set_at: pin.setAt.toISOString(),
    applied_at: applied ? (controller?.configAppliedAt?.toISOString() ?? null) : null,
  }
}

/** The "Safe PIN in sync" diagnostics fact: null (No data) while no PIN was ever saved. */
export function pinInSync(pin: SavedPin, controller: ControllerState): boolean | null {
  return pin ? isApplied(pin, controller) : null
}
