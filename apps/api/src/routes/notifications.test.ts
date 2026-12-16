// Runs against a real PostgreSQL database. See the note at the top of auth.test.ts.
// Telegram is replaced by a fake client, so nothing leaves the machine.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import type { ErrorBody } from '../lib/errors'
import { hashPassword } from '../lib/password'
import { createSecretBox } from '../lib/secret-box'
import { SESSION_COOKIE } from '../lib/session-guard'
import type { TelegramClient, TelegramResult } from '../lib/telegram'
import { deleteExpiredRecords } from '../services/cleanup'
import { NotificationService } from '../services/notifications'
import { authRoutes } from './auth'
import { notificationRoutes } from './notifications'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

const token = '123456789:AAHfakeTokenValueForTestsOnly_123456'
const newToken = '123456789:AAHanotherFakeTokenForTests_98765432'
const chatId = '-1001234567890'

type Credentials = { headers: Record<string, string>; userId: string }

describe.skipIf(!usableDatabase)('notification routes', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const password = 'correct horse battery'
  const passwordHash = hashPassword(password)
  const key = new Uint8Array(32).fill(3)

  let clock = Date.now()
  let getMeResult: TelegramResult<{ username: string | null }> = { ok: true, value: { username: 'smartsafe_bot' } }
  let sendResults: TelegramResult<{ messageId: number }>[] = []
  let sent: { botToken: string; chatId: string; text: string }[] = []

  const telegram: TelegramClient = {
    getMe: async () => getMeResult,
    sendMessage: async (botToken, chat, text) => {
      sent.push({ botToken, chatId: chat, text })
      return sendResults.shift() ?? { ok: true, value: { messageId: 1 } }
    },
    sendPhoto: async () => ({ ok: true, value: { messageId: 1 } }),
  }

  const serviceWith = (secretKey: Uint8Array) =>
    new NotificationService({
      db,
      secrets: createSecretBox(secretKey, 'telegram-bot-token'),
      telegram,
      now: () => clock,
      minGapMs: 0,
    })

  let notifications = serviceWith(key)

  const buildApp = () =>
    createApp()
      .use(authRoutes({ db, secureCookies: true, now: () => clock }))
      .use(notificationRoutes({ db, notifications, now: () => clock }))

  let app = buildApp()

  const call = (method: string, path: string, headers: Record<string, string> = {}, body?: unknown) =>
    app.handle(
      new Request(`http://localhost/api/v1${path}`, {
        method,
        headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...headers },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      }),
    )

  const errorOf = async (response: Response) => ((await response.json()) as ErrorBody).error

  const signInAs = async (email: string, role: 'master' | 'member'): Promise<Credentials> => {
    await db.user.create({ data: { name: 'Test User', email, passwordHash: await passwordHash, role } })
    const response = await call('POST', '/auth/login', {}, { email, password })
    const body = (await response.json()) as { csrf_token: string; user: { id: string } }
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith(`${SESSION_COOKIE}=`)) ?? ''
    return { headers: { cookie: cookie.split(';')[0] ?? '', 'x-csrf-token': body.csrf_token }, userId: body.user.id }
  }

  const configure = (headers: Record<string, string>, body: Record<string, unknown> = {}) =>
    call('PUT', '/settings/notifications/destinations/telegram', headers, {
      bot_token: token,
      chat_id: chatId,
      enabled: true,
      ...body,
    })

  const clearTables = async () => {
    await db.notificationDelivery.deleteMany()
    await db.notificationRoute.deleteMany()
    await db.notificationDestination.deleteMany()
    await db.safePin.deleteMany()
    await db.accountAuditLog.deleteMany()
    await db.session.deleteMany()
    await db.user.updateMany({ data: { createdByUserId: null } })
    await db.user.deleteMany()
  }

  beforeEach(async () => {
    await clearTables()
    clock = Date.now()
    getMeResult = { ok: true, value: { username: 'smartsafe_bot' } }
    sendResults = []
    sent = []
    notifications = serviceWith(key)
    app = buildApp()
  })

  afterAll(async () => {
    await clearTables()
    await db.$disconnect()
  })

  describe('access', () => {
    test('a Member reads the history and nothing else', async () => {
      const { headers } = await signInAs('member@example.com', 'member')

      expect((await call('GET', '/settings/notifications/deliveries', headers)).status).toBe(200)
      expect((await call('GET', '/settings/notifications', headers)).status).toBe(403)
      expect((await configure(headers)).status).toBe(403)
      expect((await call('POST', '/settings/notifications/destinations/telegram/test', headers)).status).toBe(403)
      expect(
        (await call('PUT', '/settings/notifications/routing', headers, {
          routes: [{ category: 'door.state_changed', telegram_enabled: true }],
        })).status,
      ).toBe(403)
    })

    test('everything needs a session', async () => {
      expect((await call('GET', '/settings/notifications/deliveries')).status).toBe(401)
      expect((await call('GET', '/settings/notifications')).status).toBe(401)
    })

    test('responses are never cached', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      expect((await call('GET', '/settings/notifications', headers)).headers.get('cache-control')).toBe('no-store')
    })
  })

  describe('Telegram configuration', () => {
    test('starts unconfigured with the default routes', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const body = (await (await call('GET', '/settings/notifications', headers)).json()) as {
        telegram: Record<string, unknown>
        routes: { category: string; telegram_enabled: boolean }[]
      }

      expect(body.telegram).toEqual({
        configured: false,
        enabled: false,
        token_readable: false,
        bot_token_hint: null,
        bot_username: null,
        chat_id: null,
        updated_at: null,
        last_test: null,
      })
      expect(body.routes.find((route) => route.category === 'door.state_changed')?.telegram_enabled).toBe(false)
      expect(body.routes[0]).toEqual({ category: 'alarm.door_forced', telegram_enabled: true })
      expect(body.routes).toHaveLength(7)
    })

    test('saves an encrypted token and never returns it', async () => {
      const { headers, userId } = await signInAs('master@example.com', 'master')
      const response = await configure(headers)
      const text = await response.text()

      expect(response.status).toBe(200)
      expect(text).not.toContain(token)
      expect(JSON.parse(text).telegram).toMatchObject({
        configured: true,
        enabled: true,
        token_readable: true,
        bot_token_hint: token.slice(-4),
        bot_username: 'smartsafe_bot',
        chat_id: chatId,
      })

      const row = await db.notificationDestination.findUniqueOrThrow({ where: { id: 1 } })
      expect(row.botTokenCiphertext).not.toContain(token)
      expect(row.updatedByUserId).toBe(userId)

      const audit = await db.accountAuditLog.findFirstOrThrow({ where: { action: 'notifications.telegram_saved' } })
      expect(audit).toMatchObject({ actorUserId: userId, targetUserId: userId })
      expect(audit.metadata).toEqual({ notification_fields: ['bot_token', 'chat_id', 'enabled'] })
      expect(JSON.stringify(audit.metadata)).not.toContain(token)
    })

    test('the first save needs a token, and formats are checked', async () => {
      const { headers } = await signInAs('master@example.com', 'master')

      const missing = await configure(headers, { bot_token: undefined })
      expect(missing.status).toBe(422)
      expect((await errorOf(missing)).fields).toHaveProperty('bot_token')

      const malformed = await configure(headers, { bot_token: 'abc', chat_id: 'my group' })
      expect(Object.keys((await errorOf(malformed)).fields ?? {}).sort()).toEqual(['bot_token', 'chat_id'])
      expect(await db.notificationDestination.count()).toBe(0)
    })

    test('a token Telegram rejects is not saved', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      getMeResult = { ok: false, code: 'token_invalid', retryable: false }
      const response = await configure(headers)

      expect(response.status).toBe(422)
      expect((await errorOf(response)).fields?.bot_token).toBe('Telegram did not accept this bot token.')
      expect(await db.notificationDestination.count()).toBe(0)
    })

    test('an unreachable Telegram saves nothing', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      getMeResult = { ok: false, code: 'timeout', retryable: true }
      const response = await configure(headers)

      expect(response.status).toBe(502)
      expect((await errorOf(response)).code).toBe('telegram_unavailable')
      expect(await db.notificationDestination.count()).toBe(0)
    })

    test('leaving the token out keeps the current one', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)
      const before = await db.notificationDestination.findUniqueOrThrow({ where: { id: 1 } })

      const response = await configure(headers, { bot_token: '', enabled: false })
      const after = await db.notificationDestination.findUniqueOrThrow({ where: { id: 1 } })

      expect(response.status).toBe(200)
      expect(after.botTokenCiphertext).toBe(before.botTokenCiphertext)
      expect(after.enabled).toBe(false)
    })

    test('a token sealed with another key reads as unreadable until it is saved again', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)

      notifications = serviceWith(new Uint8Array(32).fill(8))
      app = buildApp()
      const settings = (await (await call('GET', '/settings/notifications', headers)).json()) as {
        telegram: { token_readable: boolean }
      }
      expect(settings.telegram.token_readable).toBe(false)
      expect((await configure(headers, { bot_token: undefined })).status).toBe(422)

      const test = await call('POST', '/settings/notifications/destinations/telegram/test', headers)
      expect((await errorOf(test)).code).toBe('telegram_token_unreadable')

      expect((await configure(headers, { bot_token: newToken })).status).toBe(200)
    })
  })

  describe('test message', () => {
    const sendTest = (headers: Record<string, string>) =>
      call('POST', '/settings/notifications/destinations/telegram/test', headers)

    test('needs a configuration', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const response = await sendTest(headers)
      expect(response.status).toBe(409)
      expect((await errorOf(response)).code).toBe('telegram_not_configured')
    })

    test('sends to the group, records the result, and works while the switch is off', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers, { enabled: false })
      const response = await sendTest(headers)
      const body = (await response.json()) as { delivery: { category: string; status: string; error_code: null } }

      expect(response.status).toBe(200)
      expect(body.delivery).toMatchObject({ category: 'test', status: 'delivered', error_code: null })
      expect(sent).toEqual([{ botToken: token, chatId, text: '✅ SmartSafe test message\nTelegram notifications are working.' }])

      const settings = (await (await call('GET', '/settings/notifications', headers)).json()) as {
        telegram: { last_test: { status: string } }
      }
      expect(settings.telegram.last_test.status).toBe('delivered')
      expect(await db.accountAuditLog.count({ where: { action: 'notifications.test_sent' } })).toBe(1)
    })

    test('a failure is still recorded, with its code only', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)
      sendResults = [{ ok: false, code: 'chat_not_found', retryable: false }]
      const body = (await (await sendTest(headers)).json()) as { delivery: { status: string; error_code: string } }

      expect(body.delivery).toMatchObject({ status: 'failed', error_code: 'chat_not_found' })
    })

    test('is limited to 5 per 10 minutes', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)
      for (let index = 0; index < 5; index += 1) expect((await sendTest(headers)).status).toBe(200)

      const limited = await sendTest(headers)
      expect(limited.status).toBe(429)
      expect(limited.headers.get('retry-after')).not.toBeNull()
    })
  })

  describe('routing', () => {
    const route = (headers: Record<string, string>, routes: unknown[]) =>
      call('PUT', '/settings/notifications/routing', headers, { routes })

    test('saves a change and returns every category', async () => {
      const { headers, userId } = await signInAs('master@example.com', 'master')
      const response = await route(headers, [{ category: 'door.state_changed', telegram_enabled: true }])
      const body = (await response.json()) as { routes: { category: string; telegram_enabled: boolean }[] }

      expect(response.status).toBe(200)
      expect(body.routes).toHaveLength(7)
      expect(body.routes.find((entry) => entry.category === 'door.state_changed')?.telegram_enabled).toBe(true)

      const audit = await db.accountAuditLog.findFirstOrThrow({ where: { action: 'notifications.routing_updated' } })
      expect(audit).toMatchObject({ actorUserId: userId, metadata: { categories: ['door.state_changed'] } })
    })

    test('accepts the forced-door category', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const response = await route(headers, [{ category: 'alarm.door_forced', telegram_enabled: false }])
      const body = (await response.json()) as { routes: { category: string; telegram_enabled: boolean }[] }

      expect(response.status).toBe(200)
      expect(body.routes.find((entry) => entry.category === 'alarm.door_forced')?.telegram_enabled).toBe(false)
    })

    test('accepts every category at once', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const all = [
        'alarm.door_forced',
        'motion.unexpected',
        'access.denied',
        'door.state_changed',
        'environment.threshold',
        'device.connectivity',
        'camera.upload_failed',
      ].map((category) => ({ category, telegram_enabled: true }))
      const response = await route(headers, all)
      const body = (await response.json()) as { routes: { category: string; telegram_enabled: boolean }[] }

      expect(response.status).toBe(200)
      expect(body.routes).toEqual(all)
    })

    test('a route saved before the forced-door category still reads the same', async () => {
      const { headers, userId } = await signInAs('master@example.com', 'master')
      await db.notificationRoute.create({
        data: { category: 'access.denied', telegramEnabled: false, updatedByUserId: userId },
      })
      const body = (await (await call('GET', '/settings/notifications', headers)).json()) as {
        routes: { category: string; telegram_enabled: boolean }[]
      }

      expect(body.routes.find((entry) => entry.category === 'access.denied')?.telegram_enabled).toBe(false)
      expect(body.routes.find((entry) => entry.category === 'alarm.door_forced')?.telegram_enabled).toBe(true)
    })

    test('an unchanged value writes nothing', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await route(headers, [{ category: 'motion.unexpected', telegram_enabled: true }])
      expect(await db.notificationRoute.count()).toBe(0)
      expect(await db.accountAuditLog.count()).toBe(0)
    })

    test('rejects unknown and repeated categories', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      expect((await route(headers, [{ category: 'discord', telegram_enabled: true }])).status).toBe(422)
      expect(
        (await route(headers, [
          { category: 'door.state_changed', telegram_enabled: true },
          { category: 'door.state_changed', telegram_enabled: false },
        ])).status,
      ).toBe(422)
      expect(await db.notificationRoute.count()).toBe(0)
    })
  })

  describe('delivery history', () => {
    type History = {
      summary: { sent: number; delivered: number; failed: number }
      deliveries: Record<string, unknown>[]
      next_cursor: string | null
      page: number | null
      total: number
    }

    const seed = async (count: number, data: { status?: 'delivered' | 'failed'; hoursAgo?: number } = {}) => {
      for (let index = 0; index < count; index += 1) {
        const at = new Date(clock - (data.hoursAgo ?? 0) * 3_600_000 - index * 1000)
        await db.notificationDelivery.create({
          data: { category: 'motion.unexpected', status: data.status ?? 'delivered', occurredAt: at, createdAt: at, finishedAt: at },
        })
      }
    }

    test('summarises the last 24 hours and pages newest first', async () => {
      const { headers } = await signInAs('member@example.com', 'member')
      await seed(3)
      await seed(2, { status: 'failed' })
      await seed(4, { hoursAgo: 30 })

      const first = (await (await call('GET', '/settings/notifications/deliveries?limit=4', headers)).json()) as History
      expect(first.summary).toMatchObject({ sent: 5, delivered: 3, failed: 2 })
      expect(first.deliveries).toHaveLength(4)
      expect(Object.keys(first.deliveries[0] ?? {}).sort()).toEqual(['category', 'error_code', 'id', 'sent_at', 'status'])

      const ids = new Set(first.deliveries.map((row) => row.id))
      let cursor = first.next_cursor
      while (cursor) {
        const page = (await (await call('GET', `/settings/notifications/deliveries?limit=4&cursor=${cursor}`, headers)).json()) as History
        page.deliveries.forEach((row) => ids.add(row.id))
        cursor = page.next_cursor
      }
      expect(ids.size).toBe(9)
    })

    test('pages by number with the total', async () => {
      const { headers } = await signInAs('member@example.com', 'member')
      await seed(9)
      const page = async (number: number) =>
        (await (await call('GET', `/settings/notifications/deliveries?limit=4&page=${number}`, headers)).json()) as History
      const pages = await Promise.all([1, 2, 3].map(page))
      expect(pages.map(({ deliveries }) => deliveries.length)).toEqual([4, 4, 1])
      expect(pages[2]).toMatchObject({ page: 3, total: 9, next_cursor: null })
      expect(new Set(pages.flatMap(({ deliveries }) => deliveries.map((row) => row.id))).size).toBe(9)
    })

    test('rejects a malformed cursor or limit', async () => {
      const { headers } = await signInAs('member@example.com', 'member')
      expect((await call('GET', '/settings/notifications/deliveries?cursor=nope', headers)).status).toBe(422)
      expect((await call('GET', '/settings/notifications/deliveries?page=0', headers)).status).toBe(422)
      expect((await call('GET', '/settings/notifications/deliveries?limit=500', headers)).status).toBe(422)
    })

    test('cleanup removes finished rows after 90 days and keeps pending ones', async () => {
      const old = new Date(clock - 91 * 24 * 3_600_000)
      await db.notificationDelivery.create({ data: { category: 'test', status: 'delivered', occurredAt: old, createdAt: old } })
      await db.notificationDelivery.create({ data: { category: 'motion.unexpected', occurredAt: old, createdAt: old, nextAttemptAt: old } })
      await seed(1, { hoursAgo: 24 * 89 })

      expect(await deleteExpiredRecords(db, new Date(clock))).toMatchObject({ deliveries: 1 })
      expect(await db.notificationDelivery.count()).toBe(2)
    })
  })

  describe('event queue', () => {
    const occurredAt = new Date('2026-11-07T07:32:00Z')

    test('queues only when Telegram is on and the category is routed', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      expect(await notifications.enqueueEvent({ category: 'motion.unexpected', occurredAt })).toBeNull()

      await configure(headers, { enabled: false })
      expect(await notifications.enqueueEvent({ category: 'motion.unexpected', occurredAt })).toBeNull()

      await configure(headers, { bot_token: undefined, enabled: true })
      expect(await notifications.enqueueEvent({ category: 'door.state_changed', occurredAt })).toBeNull()
      expect(await notifications.enqueueEvent({ category: 'motion.unexpected', occurredAt })).not.toBeNull()
    })

    test('queues a forced-door alarm by default', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)
      expect(await notifications.enqueueEvent({ category: 'alarm.door_forced', occurredAt })).not.toBeNull()

      expect(await notifications.processDue()).toBe(1)
      expect(sent[0]?.text).toBe('🚨 SmartSafe · Safe forced open\n7 Nov 2026, 14:32 WIB')
    })

    test('sends the message and clears its detail', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)
      const id = await notifications.enqueueEvent({ category: 'motion.unexpected', detail: 'Safe moved', occurredAt })

      expect(await notifications.processDue()).toBe(1)
      expect(sent[0]?.text).toBe('🚨 SmartSafe · Unexpected movement\nSafe moved\n7 Nov 2026, 14:32 WIB')
      const row = await db.notificationDelivery.findUniqueOrThrow({ where: { id: id ?? '' } })
      expect(row).toMatchObject({ status: 'delivered', attemptCount: 1, detail: null, nextAttemptAt: null })
    })

    test('retries a temporary failure, then gives up after 3 retries', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)
      const id = (await notifications.enqueueEvent({ category: 'motion.unexpected', occurredAt })) ?? ''
      sendResults = Array.from({ length: 4 }, () => ({ ok: false as const, code: 'timeout' as const, retryable: true }))

      await notifications.processDue()
      const pending = await db.notificationDelivery.findUniqueOrThrow({ where: { id } })
      expect(pending).toMatchObject({ status: 'pending', attemptCount: 1, errorCode: 'timeout' })
      expect(pending.nextAttemptAt?.getTime()).toBe(clock + 5_000)

      // Not due yet.
      expect(await notifications.processDue()).toBe(0)

      for (const wait of [5_000, 30_000, 120_000]) {
        clock += wait
        await notifications.processDue()
      }
      expect(await db.notificationDelivery.findUniqueOrThrow({ where: { id } })).toMatchObject({
        status: 'failed',
        attemptCount: 4,
        errorCode: 'timeout',
        nextAttemptAt: null,
      })
      expect(sent).toHaveLength(4)
    })

    test('a switch turned off before sending fails the message without sending', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)
      const id = (await notifications.enqueueEvent({ category: 'motion.unexpected', occurredAt })) ?? ''
      await configure(headers, { bot_token: undefined, enabled: false })

      await notifications.processDue()
      expect(await db.notificationDelivery.findUniqueOrThrow({ where: { id } })).toMatchObject({
        status: 'failed',
        errorCode: 'telegram_disabled',
      })
      expect(sent).toHaveLength(0)
    })

    test('a stop during the gap between messages leaves the rest pending and unclaimed', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await configure(headers)
      // The gap never ends on its own, so only the stop can end the run.
      const service = new NotificationService({
        db,
        secrets: createSecretBox(key, 'telegram-bot-token'),
        telegram,
        now: () => clock,
        minGapMs: 3000,
        sleep: () => new Promise(() => {}),
      })
      await service.enqueueEvent({ category: 'motion.unexpected', occurredAt })
      const second = (await service.enqueueEvent({ category: 'motion.unexpected', occurredAt })) ?? ''

      const run = service.processDue()
      while (sent.length === 0) await Bun.sleep(5)
      service.stop()

      expect(await run).toBe(1)
      expect(await db.notificationDelivery.findUniqueOrThrow({ where: { id: second } })).toMatchObject({
        status: 'pending',
        attemptCount: 0,
        nextAttemptAt: new Date(clock),
      })
      expect(await service.processDue()).toBe(0)
      expect(sent).toHaveLength(1)
    })
  })
})
