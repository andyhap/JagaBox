import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

const ALGORITHM = 'aes-256-gcm'
const IV_BYTES = 12
const TAG_BYTES = 16

export type SecretBox = {
  /** Identifies the key without revealing it, so a value sealed with another key is recognised. */
  readonly keyId: string
  seal(plaintext: string): string
  /** Returns undefined for a value sealed with another key, for another purpose, or altered. */
  open(sealed: string): string | undefined
}

/**
 * AES-256-GCM for a server-side secret such as the Telegram Bot Token
 * (docs/system-design/database.md, section 2.8). The sealed form is base64 of
 * IV, authentication tag, and ciphertext. `purpose` is bound in as associated data,
 * so a value sealed for one use cannot be opened for another.
 */
export function createSecretBox(key: Uint8Array, purpose: string): SecretBox {
  if (key.length !== 32) throw new Error('The secret box needs a 32-byte key.')
  const aad = Buffer.from(purpose, 'utf8')

  return {
    keyId: createHash('sha256').update(key).digest('hex').slice(0, 16),

    seal(plaintext) {
      const iv = randomBytes(IV_BYTES)
      const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES })
      cipher.setAAD(aad)
      const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
      return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64')
    },

    open(sealed) {
      const bytes = Buffer.from(sealed, 'base64')
      if (bytes.length <= IV_BYTES + TAG_BYTES) return undefined
      try {
        const decipher = createDecipheriv(ALGORITHM, key, bytes.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES })
        decipher.setAAD(aad)
        decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES))
        return Buffer.concat([decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString('utf8')
      } catch {
        return undefined
      }
    },
  }
}
