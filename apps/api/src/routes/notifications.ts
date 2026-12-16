import { Elysia, t } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import { ApiError } from '../lib/errors'
import { NOTIFICATION_CATEGORIES } from '../lib/notification-catalogue'
import { AttemptLimiter } from '../lib/rate-limit'
import { sessionGuard } from '../lib/session-guard'
import type { NotificationService } from '../services/notifications'

const TEST_WINDOW_MS = 10 * 60 * 1000
const MAX_TESTS_PER_WINDOW = 5

export type NotificationRoutesOptions = {
  db: PrismaClient
  notifications: NotificationService
  now?: () => number
}

// docs/system-design/api-contracts.md, section 7. Everything is Master only except the
// delivery history, which a Member may read (docs/system-design/authorization.md).
export function notificationRoutes({ db, notifications, now }: NotificationRoutesOptions) {
  const testLimiter = new AttemptLimiter(MAX_TESTS_PER_WINDOW, TEST_WINDOW_MS, now)

  return new Elysia({ prefix: '/api/v1/settings/notifications' })
    .use(sessionGuard(db))
    .onAfterHandle(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .get('/', () => notifications.getSettings(), { session: 'master' })
    .put(
      '/destinations/telegram',
      ({ auth, body }) =>
        notifications.saveTelegram(auth.session.user.id, {
          botToken: body.bot_token,
          chatId: body.chat_id,
          enabled: body.enabled,
        }),
      {
        session: 'master',
        body: t.Object({
          bot_token: t.Optional(t.String({ maxLength: 100 })),
          chat_id: t.String({ maxLength: 32 }),
          enabled: t.Boolean(),
        }),
      },
    )
    .post(
      '/destinations/telegram/test',
      async ({ auth, set }) => {
        const userId = auth.session.user.id
        const retryAfter = testLimiter.take(userId)
        if (retryAfter !== undefined) {
          set.headers['retry-after'] = String(retryAfter)
          throw new ApiError(429, 'rate_limited', 'Too many test messages. Try again later.')
        }
        try {
          return { delivery: await notifications.sendTest(userId) }
        } catch (error) {
          // Nothing was sent, so the attempt does not count.
          testLimiter.refund(userId)
          throw error
        }
      },
      { session: 'master' },
    )
    .put(
      '/routing',
      ({ auth, body }) =>
        notifications.saveRoutes(
          auth.session.user.id,
          body.routes.map(({ category, telegram_enabled }) => ({ category, telegramEnabled: telegram_enabled })),
        ),
      {
        session: 'master',
        body: t.Object({
          routes: t.Array(t.Object({ category: t.String({ maxLength: 64 }), telegram_enabled: t.Boolean() }), {
            minItems: 1,
            maxItems: NOTIFICATION_CATEGORIES.length,
          }),
        }),
      },
    )
    .get('/deliveries', ({ query }) => notifications.listDeliveries(query), {
      session: 'active',
      query: t.Object({
        limit: t.Optional(t.Numeric({ minimum: 1, maximum: 50, multipleOf: 1 })),
        page: t.Optional(t.Numeric({ minimum: 1, maximum: 100_000, multipleOf: 1 })),
        cursor: t.Optional(t.String({ maxLength: 200 })),
      }),
    })
}
