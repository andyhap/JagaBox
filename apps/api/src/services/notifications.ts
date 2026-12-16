import type { NotificationDestination, Prisma, PrismaClient } from '../generated/prisma/client'
import { recordAudit } from '../lib/audit'
import { ApiError, describeError, validationError } from '../lib/errors'
import {
  defaultTelegramRoute,
  isNotificationCategory,
  NOTIFICATION_CATEGORIES,
  TEST_CATEGORY,
} from '../lib/notification-catalogue'
import type { NotificationCategory } from '../lib/notification-catalogue'
import type { EvidenceStore } from '../lib/evidence-store'
import { cleanDetail, eventMessage, photoCaption, testMessage } from '../lib/notification-messages'
import type { SecretBox } from '../lib/secret-box'
import type { TelegramClient, TelegramErrorCode, TelegramResult } from '../lib/telegram'

// Telegram settings, routing, delivery history, and the send queue
// (docs/system-design/api-contracts.md, section 7; database.md, sections 2.8 to 2.10).

const DESTINATION_ID = 1
const DAY_MS = 24 * 60 * 60 * 1000
// Telegram allows about 20 messages a minute to one group.
const MIN_GAP_MS = 3000
// The first attempt plus one retry after each delay.
const RETRY_DELAYS_MS = [5_000, 30_000, 120_000]
// A claimed row is not picked up again while it is being sent.
const CLAIM_LEASE_MS = 60_000
const MAX_PER_RUN = 20

const BOT_TOKEN_PATTERN = /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/
const CHAT_ID_PATTERN = /^-?[1-9]\d{0,19}$/

export type DeliveryErrorCode =
  | TelegramErrorCode
  | 'telegram_disabled'
  | 'not_configured'
  | 'token_unreadable'
  // The photo row or its file is gone, for example deleted by the cleanup: not retried.
  // Also the code while a disk read error is retried like a retryable Telegram error.
  | 'photo_unavailable'

export type NotificationServiceOptions = {
  db: PrismaClient
  secrets: SecretBox
  telegram: TelegramClient
  /** Where alarm photos are read from. Without it, a photo row fails as photo_unavailable. */
  evidence?: EvidenceStore
  now?: () => number
  sleep?: (ms: number) => Promise<void>
  minGapMs?: number
  retryDelaysMs?: readonly number[]
}

type DeliveryRow = {
  id: string
  category: string
  status: 'pending' | 'delivered' | 'failed'
  errorCode: string | null
  createdAt: Date
}

export type DeliveryView = {
  id: string
  category: string
  status: 'pending' | 'delivered' | 'failed'
  error_code: string | null
  sent_at: string
}

export type TelegramInput = { botToken?: string; chatId: string; enabled: boolean }

/** A failed attempt: a Telegram failure, or a photo that could not be read from disk. */
export type AttemptFailure = {
  ok: false
  code: DeliveryErrorCode
  retryable: boolean
  retryAfterSeconds?: number
}

export type NextStep =
  | { kind: 'delivered' }
  | { kind: 'retry'; delayMs: number; errorCode: DeliveryErrorCode }
  | { kind: 'failed'; errorCode: DeliveryErrorCode }

const DELIVERY_FIELDS = { id: true, category: true, status: true, errorCode: true, createdAt: true } as const

/** What happens after an attempt. `attemptCount` includes the attempt just made. */
export function nextStep(
  result: TelegramResult<unknown> | AttemptFailure,
  attemptCount: number,
  retryDelaysMs: readonly number[] = RETRY_DELAYS_MS,
): NextStep {
  if (result.ok) return { kind: 'delivered' }
  const delay = retryDelaysMs[attemptCount - 1]
  if (!result.retryable || delay === undefined) return { kind: 'failed', errorCode: result.code }
  return { kind: 'retry', delayMs: Math.max(delay, (result.retryAfterSeconds ?? 0) * 1000), errorCode: result.code }
}

export function deliveryView({ id, category, status, errorCode, createdAt }: DeliveryRow): DeliveryView {
  return { id, category, status, error_code: errorCode, sent_at: createdAt.toISOString() }
}

/** Opaque to clients: the position of the last row on a page. */
export function encodeCursor({ createdAt, id }: { createdAt: Date; id: string }): string {
  return Buffer.from(`${createdAt.toISOString()}|${id}`, 'utf8').toString('base64url')
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function decodeCursor(cursor: string): { createdAt: Date; id: string } | undefined {
  const [time, id, extra] = Buffer.from(cursor, 'base64url').toString('utf8').split('|')
  if (!time || !id || extra !== undefined || !UUID_PATTERN.test(id)) return undefined
  const createdAt = new Date(time)
  return Number.isNaN(createdAt.getTime()) ? undefined : { createdAt, id }
}

export class NotificationService {
  private readonly db: PrismaClient
  private readonly secrets: SecretBox
  private readonly telegram: TelegramClient
  private readonly evidence: EvidenceStore | undefined
  private readonly now: () => number
  private readonly sleep: (ms: number) => Promise<void>
  private readonly minGapMs: number
  private readonly retryDelaysMs: readonly number[]

  // Sends go one at a time, so the gap between messages holds for tests and the queue alike.
  private sendChain: Promise<unknown> = Promise.resolve()
  private lastSentAt = Number.NEGATIVE_INFINITY
  private processing = false
  private stopping = false
  private wakeUp: (() => void) | undefined

  constructor({ db, secrets, telegram, evidence, now, sleep, minGapMs, retryDelaysMs }: NotificationServiceOptions) {
    this.db = db
    this.secrets = secrets
    this.telegram = telegram
    this.evidence = evidence
    this.now = now ?? Date.now
    this.sleep = sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)))
    this.minGapMs = minGapMs ?? MIN_GAP_MS
    this.retryDelaysMs = retryDelaysMs ?? RETRY_DELAYS_MS
  }

  // Settings

  async getSettings() {
    const [telegram, routes] = await Promise.all([this.telegramView(), this.routes()])
    return { telegram, routes }
  }

  async saveTelegram(actorId: string, { botToken, chatId, enabled }: TelegramInput) {
    const token = botToken?.trim() || undefined
    const chat = chatId.trim()
    const fields: Record<string, string> = {}
    if (token !== undefined && !BOT_TOKEN_PATTERN.test(token)) fields.bot_token = 'Enter the bot token from @BotFather.'
    if (!CHAT_ID_PATTERN.test(chat)) fields.chat_id = 'Enter the group chat ID, for example -1001234567890.'

    const existing = await this.destination()
    if (token === undefined && (!existing || this.readToken(existing) === undefined)) {
      fields.bot_token = 'Enter the bot token from @BotFather.'
    }
    if (Object.keys(fields).length > 0) throw validationError(fields)

    let sealedToken: Pick<NotificationDestination, 'botTokenCiphertext' | 'botTokenKeyId' | 'botTokenHint' | 'botUsername'> | undefined
    if (token !== undefined) {
      const me = await this.telegram.getMe(token)
      if (!me.ok) {
        if (me.retryable) throw new ApiError(502, 'telegram_unavailable', 'Telegram could not be reached. Try again.')
        throw validationError({ bot_token: 'Telegram did not accept this bot token.' })
      }
      sealedToken = {
        botTokenCiphertext: this.secrets.seal(token),
        botTokenKeyId: this.secrets.keyId,
        botTokenHint: token.slice(-4),
        botUsername: me.value.username,
      }
    }

    const changed: ('bot_token' | 'chat_id' | 'enabled')[] = []
    if (sealedToken) changed.push('bot_token')
    if (existing?.chatId !== chat) changed.push('chat_id')
    if (existing?.enabled !== enabled) changed.push('enabled')

    await this.db.$transaction(async (tx) => {
      const data = { chatId: chat, enabled, updatedByUserId: actorId, ...sealedToken }
      if (existing) {
        await tx.notificationDestination.update({ where: { id: DESTINATION_ID }, data })
      } else if (sealedToken) {
        await tx.notificationDestination.create({ data: { id: DESTINATION_ID, ...data, ...sealedToken } })
      }
      await recordAudit(tx, {
        action: 'notifications.telegram_saved',
        actorUserId: actorId,
        targetUserId: actorId,
        metadata: { notification_fields: changed },
      })
    })

    return { telegram: await this.telegramView() }
  }

  async saveRoutes(actorId: string, entries: { category: string; telegramEnabled: boolean }[]) {
    const fields: Record<string, string> = {}
    const seen = new Set<string>()
    entries.forEach(({ category }, index) => {
      if (!isNotificationCategory(category)) fields[`routes/${index}/category`] = 'Unknown event category.'
      else if (seen.has(category)) fields[`routes/${index}/category`] = 'Each category may appear once.'
      seen.add(category)
    })
    if (Object.keys(fields).length > 0) throw validationError(fields)

    const current = new Map<string, boolean>((await this.routes()).map((route) => [route.category, route.telegram_enabled]))
    const changes = entries.filter(({ category, telegramEnabled }) => current.get(category) !== telegramEnabled)

    if (changes.length > 0) {
      await this.db.$transaction(async (tx) => {
        for (const { category, telegramEnabled } of changes) {
          await tx.notificationRoute.upsert({
            where: { category },
            create: { category, telegramEnabled, updatedByUserId: actorId },
            update: { telegramEnabled, updatedByUserId: actorId },
          })
        }
        await recordAudit(tx, {
          action: 'notifications.routing_updated',
          actorUserId: actorId,
          targetUserId: actorId,
          metadata: { categories: changes.map(({ category }) => category as NotificationCategory) },
        })
      })
    }

    return { routes: await this.routes() }
  }

  // History

  /** `cursor` (mobile) wins over `page` (web) when both are sent. */
  async listDeliveries({ limit = 20, page = 1, cursor }: { limit?: number; page?: number; cursor?: string } = {}) {
    const position = cursor === undefined ? undefined : decodeCursor(cursor)
    if (cursor !== undefined && !position) throw validationError({ cursor: 'Start again from the first page.' })

    const since = new Date(this.now() - DAY_MS)
    const [rows, total, counts] = await Promise.all([
      this.db.notificationDelivery.findMany({
        where: position && {
          OR: [{ createdAt: { lt: position.createdAt } }, { createdAt: position.createdAt, id: { lt: position.id } }],
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: position ? 0 : (page - 1) * limit,
        take: limit + 1,
        select: DELIVERY_FIELDS,
      }),
      this.db.notificationDelivery.count(),
      this.db.notificationDelivery.groupBy({
        by: ['status'],
        where: { createdAt: { gte: since } },
        _count: { _all: true },
      }),
    ])

    const countOf = (status: string) => counts.find((count) => count.status === status)?._count._all ?? 0
    const rowsOnPage = rows.slice(0, limit)
    const last = rowsOnPage.at(-1)

    return {
      summary: {
        since: since.toISOString(),
        sent: counts.reduce((total, count) => total + count._count._all, 0),
        delivered: countOf('delivered'),
        failed: countOf('failed'),
      },
      deliveries: rowsOnPage.map(deliveryView),
      next_cursor: rows.length > limit && last ? encodeCursor(last) : null,
      page: position ? null : page,
      total,
    }
  }

  // Sending

  /** Sends a test message now, without retries, and records it. */
  async sendTest(actorId: string): Promise<DeliveryView> {
    const destination = await this.destination()
    if (!destination) throw new ApiError(409, 'telegram_not_configured', 'Configure Telegram first.')
    const token = this.readToken(destination)
    if (token === undefined) {
      throw new ApiError(409, 'telegram_token_unreadable', 'Enter the bot token again, then send the test.')
    }

    const chatId = destination.chatId
    const result = await this.send(() => this.telegram.sendMessage(token, chatId, testMessage()))
    const at = new Date(this.now())
    const status = result.ok ? 'delivered' : 'failed'

    const row = await this.db.$transaction(async (tx) => {
      const created = await tx.notificationDelivery.create({
        data: {
          category: TEST_CATEGORY,
          status,
          attemptCount: 1,
          errorCode: result.ok ? null : result.code,
          occurredAt: at,
          createdAt: at,
          finishedAt: at,
        },
        select: DELIVERY_FIELDS,
      })
      await recordAudit(tx, {
        action: 'notifications.test_sent',
        actorUserId: actorId,
        targetUserId: actorId,
        metadata: { delivery_status: status },
      })
      return created
    })
    return deliveryView(row)
  }

  /**
   * Queues a message for a device event when Telegram is on and the category is routed
   * there. Returns the delivery id, or null when nothing is sent. Pass `tx` so the message
   * commits together with the state change that caused it. With `evidenceId` it queues that
   * alarm photo instead of a text message, under the same switches.
   */
  async enqueueEvent(
    {
      category,
      detail,
      occurredAt,
      evidenceId,
    }: {
      category: NotificationCategory
      detail?: string | null
      occurredAt: Date
      evidenceId?: string
    },
    tx?: Prisma.TransactionClient,
  ): Promise<string | null> {
    const client = tx ?? this.db
    // One after the other: a transaction client runs a single query at a time.
    const destination = await this.destination(client)
    const route = await client.notificationRoute.findUnique({ where: { category } })
    if (!destination?.enabled) return null
    if (!(route?.telegramEnabled ?? defaultTelegramRoute(category))) return null

    const at = new Date(this.now())
    const row = await client.notificationDelivery.create({
      data: {
        category,
        detail: cleanDetail(detail),
        occurredAt,
        createdAt: at,
        nextAttemptAt: at,
        ...(evidenceId !== undefined && { kind: 'photo' as const, evidenceId }),
      },
      select: { id: true },
    })
    return row.id
  }

  /**
   * Ends the queue run at the next message, for a shutdown. A message being sent finishes;
   * the ones after it stay pending for the next start.
   */
  stop() {
    this.stopping = true
    this.wakeUp?.()
  }

  /** Sends the queued messages that are due. A run already in progress makes this a no-op. */
  async processDue(): Promise<number> {
    if (this.processing || this.stopping) return 0
    this.processing = true
    let processed = 0
    try {
      while (processed < MAX_PER_RUN) {
        const due = await this.db.notificationDelivery.findFirst({
          where: { status: 'pending', nextAttemptAt: { lte: new Date(this.now()) } },
          orderBy: [{ nextAttemptAt: 'asc' }, { createdAt: 'asc' }],
        })
        if (!due) break

        // Waits out the gap before claiming, so a stop during the wait leaves the row unclaimed.
        await this.waitForGap()
        if (this.stopping) break
        const now = new Date(this.now())

        // The conditions repeat, so a second API process cannot send the same row.
        const claimed = await this.db.notificationDelivery.updateMany({
          where: { id: due.id, status: 'pending', nextAttemptAt: due.nextAttemptAt },
          data: { nextAttemptAt: new Date(now.getTime() + CLAIM_LEASE_MS) },
        })
        if (claimed.count === 0) continue

        await this.attempt(due)
        processed += 1
      }
    } finally {
      this.processing = false
    }
    return processed
  }

  // Internals

  private async attempt(row: {
    id: string
    kind: 'message' | 'photo'
    evidenceId: string | null
    category: string
    detail: string | null
    occurredAt: Date
    attemptCount: number
  }) {
    const destination = await this.destination()
    if (!destination) return this.finish(row.id, row.attemptCount, 'failed', 'not_configured')
    if (!destination.enabled) return this.finish(row.id, row.attemptCount, 'failed', 'telegram_disabled')
    const token = this.readToken(destination)
    if (token === undefined) return this.finish(row.id, row.attemptCount, 'failed', 'token_unreadable')
    const chatId = destination.chatId

    let result: TelegramResult<unknown> | AttemptFailure
    if (row.kind === 'photo') {
      const photo = await this.readPhoto(row.evidenceId)
      if (photo === 'missing') return this.finish(row.id, row.attemptCount, 'failed', 'photo_unavailable')
      if (photo === 'unreadable') {
        // Counted as an attempt, so a disk that stays unreadable ends the row as failed.
        result = { ok: false, code: 'photo_unavailable', retryable: true }
      } else {
        const caption = photoCaption({ category: row.category, sequence: photo.sequence, occurredAt: row.occurredAt })
        const blob = new Blob([photo.bytes], { type: 'image/jpeg' })
        result = await this.send(() => this.telegram.sendPhoto(token, chatId, blob, caption))
      }
    } else {
      const text = eventMessage({ category: row.category, detail: row.detail, occurredAt: row.occurredAt })
      result = await this.send(() => this.telegram.sendMessage(token, chatId, text))
    }
    const attemptCount = row.attemptCount + 1
    const step = nextStep(result, attemptCount, this.retryDelaysMs)

    if (step.kind === 'retry') {
      await this.db.notificationDelivery.update({
        where: { id: row.id },
        data: { attemptCount, errorCode: step.errorCode, nextAttemptAt: new Date(this.now() + step.delayMs) },
      })
      return
    }
    if (step.kind === 'delivered') return this.finish(row.id, attemptCount, 'delivered', null)
    return this.finish(row.id, attemptCount, 'failed', step.errorCode)
  }

  private async finish(id: string, attemptCount: number, status: 'delivered' | 'failed', errorCode: DeliveryErrorCode | null) {
    await this.db.notificationDelivery.update({
      where: { id },
      data: { status, attemptCount, errorCode, nextAttemptAt: null, detail: null, finishedAt: new Date(this.now()) },
    })
  }

  /** The photo of a photo row; `missing` when its row or file is gone, `unreadable` when the disk read fails. */
  private async readPhoto(
    evidenceId: string | null,
  ): Promise<{ sequence: number; bytes: Uint8Array } | 'missing' | 'unreadable'> {
    if (evidenceId === null || !this.evidence) return 'missing'
    const photo = await this.db.evidencePhoto.findUnique({
      where: { id: evidenceId },
      select: { sequence: true, storageKey: true },
    })
    if (!photo) return 'missing'
    let bytes: Uint8Array | undefined
    try {
      bytes = await this.evidence.read(photo.storageKey)
    } catch (error) {
      // The name and code only: a message from the file system carries the file's path.
      console.error(`Evidence photo read failed: ${describeError(error)}`)
      return 'unreadable'
    }
    return bytes ? { sequence: photo.sequence, bytes } : 'missing'
  }

  private async waitForGap() {
    const wait = this.lastSentAt + this.minGapMs - this.now()
    if (wait <= 0 || this.stopping) return
    await Promise.race([this.sleep(wait), new Promise<void>((resolve) => (this.wakeUp = resolve))])
    this.wakeUp = undefined
  }

  private send<T>(request: () => Promise<TelegramResult<T>>): Promise<TelegramResult<T>> {
    const run = this.sendChain.then(async () => {
      const wait = this.lastSentAt + this.minGapMs - this.now()
      if (wait > 0) await this.sleep(wait)
      try {
        return await request()
      } finally {
        this.lastSentAt = this.now()
      }
    })
    this.sendChain = run.catch(() => undefined)
    return run
  }

  private destination(client: Prisma.TransactionClient = this.db) {
    return client.notificationDestination.findUnique({ where: { id: DESTINATION_ID } })
  }

  private readToken(destination: NotificationDestination): string | undefined {
    if (destination.botTokenKeyId !== this.secrets.keyId) return undefined
    return this.secrets.open(destination.botTokenCiphertext)
  }

  private async routes() {
    const saved = await this.db.notificationRoute.findMany()
    const byCategory = new Map(saved.map((route) => [route.category, route.telegramEnabled]))
    return NOTIFICATION_CATEGORIES.map(({ code, defaultTelegram }) => ({
      category: code,
      telegram_enabled: byCategory.get(code) ?? defaultTelegram,
    }))
  }

  private async telegramView() {
    const [destination, lastTest] = await Promise.all([
      this.destination(),
      this.db.notificationDelivery.findFirst({
        where: { category: TEST_CATEGORY },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: DELIVERY_FIELDS,
      }),
    ])
    const last_test = lastTest ? deliveryView(lastTest) : null

    if (!destination) {
      return {
        configured: false,
        enabled: false,
        token_readable: false,
        bot_token_hint: null,
        bot_username: null,
        chat_id: null,
        updated_at: null,
        last_test,
      }
    }
    return {
      configured: true,
      enabled: destination.enabled,
      token_readable: this.readToken(destination) !== undefined,
      bot_token_hint: destination.botTokenHint,
      bot_username: destination.botUsername,
      chat_id: destination.chatId,
      updated_at: destination.updatedAt.toISOString(),
      last_test,
    }
  }
}
