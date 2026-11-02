import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const TOKEN_BYTES = 32
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/
const CSRF_LABEL = 'smartsafe.csrf.v1'

export function generateSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url')
}

export function isSessionToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_PATTERN.test(value)
}

// A plain digest is enough: the input is 256 bits of randomness, so it cannot be guessed.
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

// Derived from the raw token, which the database never holds, so a leaked table
// reveals no CSRF token and the value needs no storage of its own.
export function csrfTokenFor(sessionToken: string): string {
  return createHmac('sha256', sessionToken).update(CSRF_LABEL).digest('base64url')
}

export function isValidCsrfToken(sessionToken: string, presented: string | undefined): boolean {
  if (!presented) return false
  const expected = Buffer.from(csrfTokenFor(sessionToken))
  const actual = Buffer.from(presented)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}
