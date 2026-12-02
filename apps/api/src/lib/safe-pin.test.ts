import { describe, expect, test } from 'bun:test'
import {
  createPinVerifier,
  isSafePin,
  openPinVerifier,
  pinInSync,
  pinVerifierHash,
  SAFE_PIN_PURPOSE,
  safePinStatus,
  sealPinVerifier,
} from './safe-pin'
import { createSecretBox } from './secret-box'

const box = createSecretBox(new Uint8Array(32).fill(1), SAFE_PIN_PURPOSE)
const sealedWith = (sealer = box) => {
  const verifier = createPinVerifier('123412')
  return { verifier, stored: { verifierCiphertext: sealPinVerifier(sealer, verifier), verifierKeyId: sealer.keyId } }
}

describe('safe PIN format', () => {
  test('accepts exactly 6 digits from 1 to 4', () => {
    for (const pin of ['111111', '444444', '123412', '432143']) expect(isSafePin(pin)).toBe(true)
  })

  test.each([['12341'], ['1234123'], ['123410'], ['123415'], ['12a412'], [' 12341'], ['１２３４１２'], [''], [123412], [null]])(
    'refuses %p',
    (pin) => {
      expect(isSafePin(pin)).toBe(false)
    },
  )
})

describe('safe PIN verifier', () => {
  test('matches the agreed test vector: SHA-256 of the salt bytes and the ASCII digits', () => {
    const salt = Buffer.from('000102030405060708090a0b0c0d0e0f', 'hex')
    expect(pinVerifierHash(salt, '123412')).toBe('b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d')
    expect(createPinVerifier('123412', salt)).toEqual({
      salt: '000102030405060708090a0b0c0d0e0f',
      hash: 'b7907980b8f62cf2abb80ed550638782d5fe34c3bf002042cb1031f6aa54d56d',
    })
  })

  test('uses a new 16-byte salt every time', () => {
    const first = createPinVerifier('123412')
    const second = createPinVerifier('123412')
    expect(first.salt).toMatch(/^[0-9a-f]{32}$/)
    expect(first.salt).not.toBe(second.salt)
    expect(first.hash).not.toBe(second.hash)
  })

  test('refuses an invalid PIN or salt', () => {
    expect(() => createPinVerifier('123450')).toThrow()
    expect(() => createPinVerifier('123412', Buffer.alloc(8))).toThrow()
  })
})

describe('sealed verifier', () => {
  test('opens to the same salt and hash, and never holds the PIN in clear', () => {
    const { verifier, stored } = sealedWith()
    expect(openPinVerifier(box, stored)).toEqual(verifier)
    expect(stored.verifierCiphertext).not.toContain('123412')
    expect(stored.verifierCiphertext).not.toContain(verifier.hash)
  })

  test('is unreadable with another key, even when the key id is forged', () => {
    const other = createSecretBox(new Uint8Array(32).fill(2), SAFE_PIN_PURPOSE)
    const { stored } = sealedWith(other)
    expect(openPinVerifier(box, stored)).toBeUndefined()
    expect(openPinVerifier(box, { ...stored, verifierKeyId: box.keyId })).toBeUndefined()
  })

  test('is unreadable for another purpose or when altered', () => {
    const telegram = createSecretBox(new Uint8Array(32).fill(1), 'telegram-bot-token')
    expect(telegram.keyId).toBe(box.keyId)
    expect(openPinVerifier(box, sealedWith(telegram).stored)).toBeUndefined()

    const { stored } = sealedWith()
    const bytes = Buffer.from(stored.verifierCiphertext, 'base64')
    bytes[bytes.length - 1] = (bytes.at(-1) ?? 0) ^ 1
    expect(openPinVerifier(box, { ...stored, verifierCiphertext: bytes.toString('base64') })).toBeUndefined()
    // Sealed by this box but not a verifier.
    expect(openPinVerifier(box, { verifierCiphertext: box.seal('123412'), verifierKeyId: box.keyId })).toBeUndefined()
  })
})

describe('safe PIN status', () => {
  const setAt = new Date('2026-12-01T08:00:00Z')
  const appliedAt = new Date('2026-12-01T08:00:30Z')

  test('not set, waiting, and applied', () => {
    expect(safePinStatus(null, undefined)).toEqual({ status: 'not_set', mode: null, set_at: null, applied_at: null })
    expect(pinInSync(null, { appliedConfigVersion: 0, configAppliedAt: appliedAt })).toBeNull()

    const pin = { configVersion: 2, setAt, mode: 'custom' as const }
    for (const controller of [undefined, { appliedConfigVersion: null, configAppliedAt: null }, { appliedConfigVersion: 1, configAppliedAt: appliedAt }]) {
      expect(safePinStatus(pin, controller)).toEqual({ status: 'pending', mode: 'custom', set_at: setAt.toISOString(), applied_at: null })
      expect(pinInSync(pin, controller)).toBe(false)
    }

    const applied = { appliedConfigVersion: 2, configAppliedAt: appliedAt }
    expect(safePinStatus(pin, applied)).toEqual({
      status: 'applied',
      mode: 'custom',
      set_at: setAt.toISOString(),
      applied_at: appliedAt.toISOString(),
    })
    expect(pinInSync(pin, applied)).toBe(true)
  })
})
