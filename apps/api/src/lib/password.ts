import { randomBytes } from 'node:crypto'

export const MIN_PASSWORD_LENGTH = 12
// An input bound, so a huge value cannot tie up the Argon2id hasher.
export const MAX_PASSWORD_LENGTH = 128

export function passwordError(password: string): string | undefined {
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  if (password.length > MAX_PASSWORD_LENGTH) return `Use at most ${MAX_PASSWORD_LENGTH} characters.`
}

/** 24 characters from 144 random bits, well above the user password minimum. */
export function generateTemporaryPassword(): string {
  return randomBytes(18).toString('base64url')
}

export function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: 'argon2id', memoryCost: 65536, timeCost: 2 })
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return Bun.password.verify(password, hash, 'argon2id')
}

let decoyHash: Promise<string> | undefined

/** Verified against when no account matches, so response time does not reveal registered emails. */
export function getDecoyHash(): Promise<string> {
  return (decoyHash ??= hashPassword(randomBytes(32).toString('base64url')))
}
