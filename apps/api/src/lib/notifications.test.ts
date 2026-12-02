import { describe, expect, test } from 'bun:test'
import { decodeCursor, encodeCursor, nextStep } from '../services/notifications'
import { readNotificationSecretKey } from './env'
import { categoryLabel, defaultTelegramRoute, isNotificationCategory, NOTIFICATION_CATEGORIES } from './notification-catalogue'
import { cleanDetail, eventMessage, photoCaption, testMessage } from './notification-messages'
import { createSecretBox } from './secret-box'
import { classifyTelegramError, createTelegramClient } from './telegram'

const key = new Uint8Array(32).fill(7)
const otherKey = new Uint8Array(32).fill(9)
const token = '123456789:AAHfakeTokenValueForTestsOnly_123456'

describe('readNotificationSecretKey', () => {
  const valid = Buffer.from(key).toString('base64')

  test('accepts 32 bytes in base64', () => {
    expect(readNotificationSecretKey({ NOTIFICATION_SECRET_KEY: ` ${valid} ` })).toEqual(Buffer.from(key))
  })

  test('fails when missing or left as the placeholder', () => {
    expect(() => readNotificationSecretKey({})).toThrow('NOTIFICATION_SECRET_KEY is required')
    expect(() => readNotificationSecretKey({ NOTIFICATION_SECRET_KEY: 'your-notification-secret-key-here' })).toThrow(
      'NOTIFICATION_SECRET_KEY is required',
    )
  })

  test('rejects a wrong length without repeating the value', () => {
    const short = Buffer.from(new Uint8Array(16)).toString('base64')
    expect(() => readNotificationSecretKey({ NOTIFICATION_SECRET_KEY: short })).toThrow(
      /^NOTIFICATION_SECRET_KEY must be 32 random bytes in base64\. See apps\/api\/\.env\.example\.$/,
    )
  })
})

describe('createSecretBox', () => {
  const box = createSecretBox(key, 'telegram-bot-token')

  test('round-trips and never stores the plaintext', () => {
    const sealed = box.seal(token)
    expect(sealed).not.toContain(token)
    expect(box.open(sealed)).toBe(token)
  })

  test('uses a fresh IV each time', () => {
    expect(box.seal(token)).not.toBe(box.seal(token))
  })

  test('refuses another key, another purpose, or altered data', () => {
    const sealed = box.seal(token)
    expect(createSecretBox(otherKey, 'telegram-bot-token').open(sealed)).toBeUndefined()
    expect(createSecretBox(key, 'something-else').open(sealed)).toBeUndefined()

    const bytes = Buffer.from(sealed, 'base64')
    bytes[bytes.length - 1] = (bytes[bytes.length - 1] ?? 0) ^ 1
    expect(box.open(bytes.toString('base64'))).toBeUndefined()
    expect(box.open('')).toBeUndefined()
  })

  test('the key id differs per key and is not the key', () => {
    expect(box.keyId).toHaveLength(16)
    expect(box.keyId).not.toBe(createSecretBox(otherKey, 'telegram-bot-token').keyId)
    expect(Buffer.from(key).toString('hex')).not.toContain(box.keyId)
  })

  test('needs a 32-byte key', () => {
    expect(() => createSecretBox(new Uint8Array(16), 'x')).toThrow('32-byte key')
  })
})

describe('Telegram client', () => {
  type Call = { url: string; init: RequestInit }

  const fakeSend = (respond: () => Response | Promise<Response>) => {
    const calls: Call[] = []
    const send = (async (url: string, init: RequestInit) => {
      calls.push({ url, init })
      return respond()
    }) as unknown as typeof fetch
    return { send, calls }
  }

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

  test('sends plain text to the group and reports the message id', async () => {
    const { send, calls } = fakeSend(() => json({ ok: true, result: { message_id: 42 } }))
    const result = await createTelegramClient(send).sendMessage(token, '-100123', 'Hello')

    expect(result).toEqual({ ok: true, value: { messageId: 42 } })
    expect(calls[0]?.url).toBe(`https://api.telegram.org/bot${token}/sendMessage`)
    const body = JSON.parse(calls[0]?.init.body as string) as Record<string, unknown>
    expect(body).toEqual({ chat_id: '-100123', text: 'Hello', link_preview_options: { is_disabled: true } })
    expect(body).not.toHaveProperty('parse_mode')
  })

  test('sends a photo as multipart with a plain caption, the token only in the URL', async () => {
    const { send, calls } = fakeSend(() => json({ ok: true, result: { message_id: 43 } }))
    const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' })
    const result = await createTelegramClient(send).sendPhoto(token, '-100123', photo, 'Caption')

    expect(result).toEqual({ ok: true, value: { messageId: 43 } })
    expect(calls[0]?.url).toBe(`https://api.telegram.org/bot${token}/sendPhoto`)
    const body = calls[0]?.init.body
    expect(body).toBeInstanceOf(FormData)
    const form = body as FormData
    expect(form.get('chat_id')).toBe('-100123')
    expect(form.get('caption')).toBe('Caption')
    expect(form.has('parse_mode')).toBe(false)
    const file = form.get('photo') as File
    expect(file.name).toBe('photo.jpg')
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))
    // fetch sets the multipart Content-Type with its boundary.
    expect(new Headers(calls[0]?.init.headers).has('content-type')).toBe(false)
    expect([...form.values()].some((value) => typeof value === 'string' && value.includes(token))).toBe(false)
  })

  test('a failed photo is reported as a code without the token', async () => {
    const { send } = fakeSend(() => {
      throw new TypeError(`fetch failed for https://api.telegram.org/bot${token}/sendPhoto`)
    })
    const result = await createTelegramClient(send).sendPhoto(token, '-1', new Blob([]), 'x')
    expect(result).toEqual({ ok: false, code: 'network_error', retryable: true })
    expect(JSON.stringify(result)).not.toContain(token)
  })

  test('getMe returns the bot username', async () => {
    const { send } = fakeSend(() => json({ ok: true, result: { id: 1, is_bot: true, username: 'smartsafe_bot' } }))
    expect(await createTelegramClient(send).getMe(token)).toEqual({ ok: true, value: { username: 'smartsafe_bot' } })
  })

  test('a thrown fetch error becomes a code, never the error or its URL', async () => {
    const { send } = fakeSend(() => {
      throw new TypeError(`fetch failed for https://api.telegram.org/bot${token}/sendMessage`)
    })
    const result = await createTelegramClient(send).sendMessage(token, '-100123', 'Hello')

    expect(result).toEqual({ ok: false, code: 'network_error', retryable: true })
    expect(JSON.stringify(result)).not.toContain(token)
  })

  test('a timeout is reported as such', async () => {
    const { send } = fakeSend(() => {
      throw new DOMException('The operation timed out.', 'TimeoutError')
    })
    expect(await createTelegramClient(send).sendMessage(token, '-1', 'x')).toMatchObject({ code: 'timeout', retryable: true })
  })

  test('an unreadable answer is a provider error', async () => {
    const { send } = fakeSend(() => new Response('<html>bad gateway</html>', { status: 200 }))
    expect(await createTelegramClient(send).sendMessage(token, '-1', 'x')).toMatchObject({ code: 'provider_error' })
  })

  test('maps Telegram answers to short codes', () => {
    expect(classifyTelegramError(429, { parameters: { retry_after: 7 } })).toEqual({
      ok: false,
      code: 'rate_limited',
      retryable: true,
      retryAfterSeconds: 7,
    })
    expect(classifyTelegramError(502, undefined)).toMatchObject({ code: 'provider_error', retryable: true })
    expect(classifyTelegramError(401, { description: 'Unauthorized' })).toMatchObject({ code: 'token_invalid', retryable: false })
    expect(classifyTelegramError(404, undefined)).toMatchObject({ code: 'token_invalid' })
    expect(classifyTelegramError(403, { description: 'Forbidden: bot was kicked' })).toMatchObject({ code: 'bot_forbidden' })
    expect(classifyTelegramError(400, { description: 'Bad Request: chat not found' })).toMatchObject({ code: 'chat_not_found' })
    expect(classifyTelegramError(400, { description: 'Bad Request: message is too long' })).toMatchObject({
      code: 'bad_request',
      retryable: false,
    })
  })

  test('a failure carries no Telegram description', () => {
    const result = classifyTelegramError(400, { description: 'Bad Request: something with details' })
    expect(Object.keys(result).sort()).toEqual(['code', 'ok', 'retryable'])
  })
})

describe('notification catalogue and messages', () => {
  test('has the seven categories with their defaults', () => {
    expect(NOTIFICATION_CATEGORIES.map(({ code }) => code)).toEqual([
      'alarm.door_forced',
      'motion.unexpected',
      'access.denied',
      'door.state_changed',
      'environment.threshold',
      'device.connectivity',
      'camera.upload_failed',
    ])
    expect(defaultTelegramRoute('door.state_changed')).toBe(false)
    expect(defaultTelegramRoute('motion.unexpected')).toBe(true)
    expect(defaultTelegramRoute('alarm.door_forced')).toBe(true)
    expect(isNotificationCategory('test')).toBe(false)
    expect(categoryLabel('alarm.door_forced')).toBe('Safe forced open')
    expect(categoryLabel('access.denied')).toBe('Access denied (3 failed attempts)')
  })

  test('the test message is plain text', () => {
    expect(testMessage()).toBe('✅ SmartSafe test message\nTelegram notifications are working.')
  })

  test('an event message has the label, the detail, and the time in WIB', () => {
    const text = eventMessage({
      category: 'motion.unexpected',
      detail: '  Safe moved\nwhile locked  ',
      occurredAt: new Date('2026-11-07T07:32:00Z'),
    })
    expect(text).toBe('🚨 SmartSafe · Unexpected movement\nSafe moved while locked\n7 Nov 2026, 14:32 WIB')
    expect(eventMessage({ category: 'alarm.door_forced', occurredAt: new Date('2026-11-07T07:32:00Z') })).toBe(
      '🚨 SmartSafe · Safe forced open\n7 Nov 2026, 14:32 WIB',
    )
  })

  test('a photo caption has the label, the photo number, and the time in WIB', () => {
    expect(photoCaption({ category: 'motion.unexpected', sequence: 2, occurredAt: new Date('2026-11-07T07:32:00Z') })).toBe(
      '📷 SmartSafe · Unexpected movement · photo 2\n7 Nov 2026, 14:32 WIB',
    )
    expect(photoCaption({ category: 'x'.repeat(2000), sequence: 1, occurredAt: new Date() }).length).toBe(1024)
  })

  test('a missing detail leaves its line out, and a long one is cut', () => {
    expect(eventMessage({ category: 'device.connectivity', occurredAt: new Date('2026-11-07T00:05:00Z') })).toBe(
      '🚨 SmartSafe · Device offline / reconnected\n7 Nov 2026, 07:05 WIB',
    )
    expect(cleanDetail('   ')).toBeNull()
    expect(cleanDetail('x'.repeat(500))).toHaveLength(200)
  })
})

describe('delivery retries', () => {
  const delays = [5_000, 30_000, 120_000]
  const failure = (code: 'timeout' | 'chat_not_found', retryable: boolean, retryAfterSeconds?: number) => ({
    ok: false as const,
    code,
    retryable,
    ...(retryAfterSeconds !== undefined && { retryAfterSeconds }),
  })

  test('a success is delivered', () => {
    expect(nextStep({ ok: true, value: null }, 1, delays)).toEqual({ kind: 'delivered' })
  })

  test('retries after 5 s, 30 s, and 2 min, then fails', () => {
    expect(nextStep(failure('timeout', true), 1, delays)).toEqual({ kind: 'retry', delayMs: 5_000, errorCode: 'timeout' })
    expect(nextStep(failure('timeout', true), 2, delays)).toMatchObject({ delayMs: 30_000 })
    expect(nextStep(failure('timeout', true), 3, delays)).toMatchObject({ delayMs: 120_000 })
    expect(nextStep(failure('timeout', true), 4, delays)).toEqual({ kind: 'failed', errorCode: 'timeout' })
  })

  test('waits at least as long as Telegram asks', () => {
    expect(nextStep(failure('timeout', true, 60), 1, delays)).toMatchObject({ delayMs: 60_000 })
  })

  test('does not retry a permanent failure', () => {
    expect(nextStep(failure('chat_not_found', false), 1, delays)).toEqual({ kind: 'failed', errorCode: 'chat_not_found' })
  })

  test('retries a photo that could not be read on the same schedule, then fails', () => {
    const unreadable = { ok: false as const, code: 'photo_unavailable' as const, retryable: true }
    expect(nextStep(unreadable, 1, delays)).toEqual({ kind: 'retry', delayMs: 5_000, errorCode: 'photo_unavailable' })
    expect(nextStep(unreadable, 3, delays)).toMatchObject({ delayMs: 120_000 })
    expect(nextStep(unreadable, 4, delays)).toEqual({ kind: 'failed', errorCode: 'photo_unavailable' })
  })
})

describe('history cursor', () => {
  const position = { createdAt: new Date('2026-11-07T08:00:00.123Z'), id: '0b9a3f0e-5c1d-4b6e-9f2a-1c3d5e7f9a0b' }

  test('round-trips', () => {
    expect(decodeCursor(encodeCursor(position))).toEqual(position)
  })

  test('rejects anything else', () => {
    expect(decodeCursor('not-a-cursor')).toBeUndefined()
    expect(decodeCursor(Buffer.from('2026-11-07T08:00:00Z|not-a-uuid').toString('base64url'))).toBeUndefined()
    expect(decodeCursor(Buffer.from(`nonsense|${position.id}`).toString('base64url'))).toBeUndefined()
  })
})
