import { describe, expect, test } from 'bun:test'
import { emailError, nameError, namesMatch, normalizeEmail } from './accounts'
import { describeError } from './errors'
import { readEmailFrom, readEnv, readResendApiKey } from './env'
import { createResendMailer, MailDeliveryError } from './mailer'
import { hashPassword, passwordError } from './password'
import { AttemptLimiter } from './rate-limit'
import {
  csrfTokenFor,
  generateSessionToken,
  hashSessionToken,
  isSessionToken,
  isValidCsrfToken,
} from './session-token'

const databaseUrl = 'postgresql://user:hidden-value@localhost:5432/test'

describe('readEnv', () => {
  test('applies safe defaults', () => {
    expect(readEnv({ DATABASE_URL: databaseUrl })).toEqual({
      databaseUrl,
      host: '127.0.0.1',
      port: 3000,
      secureCookies: true,
    })
  })

  test('drops the Secure cookie attribute only for explicit development', () => {
    const secureCookiesFor = (NODE_ENV?: string) => readEnv({ DATABASE_URL: databaseUrl, NODE_ENV }).secureCookies
    expect(secureCookiesFor('development')).toBe(false)
    expect(secureCookiesFor('production')).toBe(true)
    expect(secureCookiesFor('staging')).toBe(true)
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

describe('readResendApiKey', () => {
  test('returns the configured key', () => {
    expect(readResendApiKey({ RESEND_API_KEY: ' fake-key ' })).toBe('fake-key')
  })

  test('refuses a missing key and the example placeholder', () => {
    expect(() => readResendApiKey({})).toThrow('RESEND_API_KEY is required')
    expect(() => readResendApiKey({ RESEND_API_KEY: 'your-resend-api-key-here' })).toThrow('RESEND_API_KEY is required')
  })
})

describe('readEmailFrom', () => {
  test('accepts an address or a named address', () => {
    expect(readEmailFrom({ EMAIL_FROM: ' no-reply@example.com ' })).toBe('no-reply@example.com')
    expect(readEmailFrom({ EMAIL_FROM: 'SmartSafe <no-reply@example.com>' })).toBe('SmartSafe <no-reply@example.com>')
  })

  test('refuses a missing value, the example placeholder, and a malformed sender', () => {
    expect(() => readEmailFrom({})).toThrow('EMAIL_FROM is required')
    expect(() => readEmailFrom({ EMAIL_FROM: 'SmartSafe <no-reply@your-domain.example>' })).toThrow('EMAIL_FROM is required')
    expect(() => readEmailFrom({ EMAIL_FROM: 'SmartSafe' })).toThrow('EMAIL_FROM must be')
    expect(() => readEmailFrom({ EMAIL_FROM: 'SmartSafe <no-reply@example.com' })).toThrow('EMAIL_FROM must be')
    expect(() => readEmailFrom({ EMAIL_FROM: 'a@b.com\r\nBcc: x@y.com' })).toThrow('EMAIL_FROM must be')
  })
})

describe('namesMatch', () => {
  test('ignores case and spacing, but not different names', () => {
    expect(namesMatch('Hana Pertiwi', '  hana   PERTIWI ')).toBe(true)
    expect(namesMatch('Hana Pertiwi', 'Hana')).toBe(false)
  })
})

describe('createResendMailer', () => {
  const call = { url: '', init: {} as RequestInit }
  const fakeSend = (status: number) =>
    (async (url: string, init: RequestInit) => {
      call.url = url
      call.init = init
      return new Response('{"message":"details with you@example.com"}', { status })
    }) as unknown as typeof fetch

  test('sends through Resend from the configured sender, with the code only in the body', async () => {
    await createResendMailer('fake-key', 'SmartSafe <no-reply@example.com>', fakeSend(200))({ to: 'you@example.com', code: '123456' })
    const payload = JSON.parse(call.init.body as string) as { from: string; to: string[]; subject: string; text: string }

    expect(call.url).toBe('https://api.resend.com/emails')
    expect((call.init.headers as Record<string, string>).Authorization).toBe('Bearer fake-key')
    expect(payload.from).toBe('SmartSafe <no-reply@example.com>')
    expect(payload.to).toEqual(['you@example.com'])
    expect(payload.text).toContain('123456')
    expect(payload.subject).not.toContain('123456')
  })

  test('a failure reports only the status', async () => {
    const send = createResendMailer('fake-key', 'SmartSafe <no-reply@example.com>', fakeSend(403))({ to: 'you@example.com', code: '123456' })
    const error = await send.catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(MailDeliveryError)
    expect((error as Error).message).toBe('Resend responded with status 403.')
  })
})

describe('session tokens', () => {
  test('are random, 256-bit, and recognized by shape', () => {
    const token = generateSessionToken()
    expect(token).not.toBe(generateSessionToken())
    expect(isSessionToken(token)).toBe(true)
    expect(isSessionToken('short')).toBe(false)
    expect(isSessionToken(undefined)).toBe(false)
  })

  test('hash is stable and does not contain the token', () => {
    const token = generateSessionToken()
    expect(hashSessionToken(token)).toBe(hashSessionToken(token))
    expect(hashSessionToken(token)).not.toContain(token)
  })

  test('CSRF token is bound to its session', () => {
    const token = generateSessionToken()
    expect(isValidCsrfToken(token, csrfTokenFor(token))).toBe(true)
    expect(isValidCsrfToken(generateSessionToken(), csrfTokenFor(token))).toBe(false)
    expect(isValidCsrfToken(token, undefined)).toBe(false)
    expect(isValidCsrfToken(token, 'wrong-length')).toBe(false)
  })
})

describe('AttemptLimiter', () => {
  test('blocks past the limit and reopens after the window', () => {
    let now = 0
    const limiter = new AttemptLimiter(2, 60_000, () => now)

    expect(limiter.take('a')).toBeUndefined()
    expect(limiter.take('a')).toBeUndefined()
    expect(limiter.take('a')).toBe(60)
    expect(limiter.take('b')).toBeUndefined()

    now = 60_000
    expect(limiter.take('a')).toBeUndefined()
  })

  test('a refund returns one attempt', () => {
    const limiter = new AttemptLimiter(1, 60_000, () => 0)
    limiter.take('a')
    limiter.refund('a')
    expect(limiter.take('a')).toBeUndefined()
  })
})

describe('describeError', () => {
  test('adds a short string code after the error name', () => {
    const error = Object.assign(new Error('connect postgresql://u:secret@host/db'), { code: 'P2010' })
    error.name = 'PrismaClientKnownRequestError'
    expect(describeError(error)).toBe('PrismaClientKnownRequestError (P2010)')
  })

  test('uses only the name when there is no code', () => {
    expect(describeError(new TypeError('boom'))).toBe('TypeError')
  })

  test('reports only the type of a non-Error value', () => {
    expect(describeError('postgresql://u:secret@host/db')).toBe('string')
    expect(describeError(undefined)).toBe('undefined')
  })

  test('drops a code that is not a short safe token', () => {
    for (const code of ['connect to postgresql://u:secret@host/db', '', 'P2010\nfake log line', 'ABCDEFGHIJK', 2010]) {
      expect(describeError(Object.assign(new Error('x'), { code }))).toBe('Error')
    }
  })
})
