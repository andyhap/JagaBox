import { describe, expect, test } from 'bun:test'
import { emailError, nameError, normalizeEmail } from './accounts'
import { readEnv } from './env'
import { hashPassword, passwordError } from './password'

const databaseUrl = 'postgresql://user:hidden-value@localhost:5432/test'

describe('readEnv', () => {
  test('applies safe defaults', () => {
    expect(readEnv({ DATABASE_URL: databaseUrl })).toEqual({ databaseUrl, host: '127.0.0.1', port: 3000 })
  })

  test('fails when DATABASE_URL is missing', () => {
    expect(() => readEnv({})).toThrow('DATABASE_URL is required')
  })

  test('never repeats a rejected value', () => {
    expect(() => readEnv({ DATABASE_URL: 'mysql://user:hidden-value@host/db' })).toThrow(
      /^DATABASE_URL must be a PostgreSQL URL\.$/,
    )
  })

  test('rejects an invalid port', () => {
    expect(() => readEnv({ DATABASE_URL: databaseUrl, PORT: '70000' })).toThrow('PORT must be')
  })
})

describe('account fields', () => {
  test('normalizes email by trimming and lowercasing', () => {
    expect(normalizeEmail('  You@Example.COM ')).toBe('you@example.com')
  })

  test('rejects a malformed email and accepts a messy valid one', () => {
    expect(emailError('you@example')).toBe('Enter a valid email address.')
    expect(emailError('  You@Example.COM ')).toBeUndefined()
  })

  test('bounds the name length after trimming', () => {
    expect(nameError('   ')).toBe('Enter a full name.')
    expect(nameError(` ${'a'.repeat(100)} `)).toBeUndefined()
    expect(nameError('a'.repeat(101))).toBe('Use at most 100 characters.')
  })
})

describe('password', () => {
  test('enforces 12 to 128 characters', () => {
    expect(passwordError('a'.repeat(11))).toBe('Use at least 12 characters.')
    expect(passwordError('a'.repeat(12))).toBeUndefined()
    expect(passwordError('a'.repeat(128))).toBeUndefined()
    expect(passwordError('a'.repeat(129))).toBe('Use at most 128 characters.')
  })

  test('hashes with Argon2id', async () => {
    const hash = await hashPassword('correct horse battery')
    expect(hash).toStartWith('$argon2id$')
    expect(await Bun.password.verify('correct horse battery', hash)).toBe(true)
    expect(await Bun.password.verify('wrong password here', hash)).toBe(false)
  })
})
