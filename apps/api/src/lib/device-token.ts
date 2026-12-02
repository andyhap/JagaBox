import { createHash, randomBytes } from 'node:crypto'

// docs/system-design/device-communication.md, section 4: `jbx_dev_` + 32 random bytes in
// base64url. The prefix keeps a device token apart from a session token, which has none.
const PREFIX = 'jbx_dev_'
const TOKEN_BYTES = 32
const TOKEN_PATTERN = /^jbx_dev_[A-Za-z0-9_-]{43}$/

export function generateDeviceToken(): string {
  return PREFIX + randomBytes(TOKEN_BYTES).toString('base64url')
}

export function isDeviceToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_PATTERN.test(value)
}

// A plain digest is enough: the input carries 256 bits of randomness, so it cannot be guessed.
export function hashDeviceToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
