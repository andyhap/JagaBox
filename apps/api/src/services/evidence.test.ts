// Runs against a real PostgreSQL database. See the note at the top of routes/auth.test.ts.
// Covers alarm photos (ticket JB-005): storage, the 60 s link to the alarm in both orders,
// the photo message, camera.upload_failed, Device Diagnostics, and the 90-day cleanup.
// Telegram is replaced by a fake client and photos go to a temporary directory.
import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import { EvidenceStore } from '../lib/evidence-store'
import { SAFE_PIN_PURPOSE } from '../lib/safe-pin'
import { createSecretBox } from '../lib/secret-box'
import type { TelegramClient } from '../lib/telegram'
import { makeJpeg } from '../lib/test-jpeg'
import { deviceRoutes } from '../routes/device'
import { deleteExpiredRecords } from './cleanup'
import { createDeviceKey, getDeviceConnection, registerSmartSafe, revokeDeviceKey } from './device-registry'
import { EvidenceMonitor } from './evidence'
import { NotificationService } from './notifications'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

const SECOND = 1000
const DAY_MS = 24 * 60 * 60 * SECOND

describe.skipIf(!usableDatabase)('alarm photos', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const secrets = createSecretBox(new Uint8Array(32).fill(7), 'telegram-bot-token')
  const pinSecrets = createSecretBox(new Uint8Array(32).fill(7), SAFE_PIN_PURPOSE)

  let clock = Date.now()
  let sentTexts: string[] = []
  let sentPhotos: { chatId: string; caption: string; bytes: Uint8Array }[] = []
  let masterId = ''
  let controllerKey = ''
  let cameraKey = ''
  let evidenceDir = ''
  let store: EvidenceStore
  let notifications: NotificationService
  let monitor: EvidenceMonitor
  let app: ReturnType<typeof buildApp>

  const telegram: TelegramClient = {
    getMe: async () => ({ ok: true, value: { username: 'smartsafe_bot' } }),
    sendMessage: async (_token, _chat, text) => {
      sentTexts.push(text)
      return { ok: true, value: { messageId: 1 } }
    },
    sendPhoto: async (_token, chatId, photo, caption) => {
      sentPhotos.push({ chatId, caption, bytes: new Uint8Array(await photo.arrayBuffer()) })
      return { ok: true, value: { messageId: 2 } }
    },
  }

  function buildApp() {
    return createApp().use(
      deviceRoutes({ db, notifications, evidence: store, pinSecrets, trustedProxyIpHeader: 'x-forwarded-for', now: () => clock }),
    )
  }

  const advance = (ms: number) => {
    clock += ms
  }

  let eventCounter = 0
  const sendEvent = (code: string, payload?: unknown) =>
    app.handle(
      new Request('http://localhost/api/v1/device/events', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${controllerKey}`,
          'content-type': 'application/json',
          'x-forwarded-for': '198.51.100.1',
        },
        body: JSON.stringify({ event_id: `boot1:${(eventCounter += 1)}`, code, payload }),
      }),
    )

  const photo = makeJpeg({ width: 800, height: 600, byteLength: 12_000 })
  const upload = (
    { reason = 'PINTU', captureId = 'cam1:1', sequence = 1 }: { reason?: string; captureId?: string; sequence?: number } = {},
    { bytes = photo, key = cameraKey }: { bytes?: Uint8Array; key?: string } = {},
  ) =>
    app.handle(
      new Request('http://localhost/api/v1/device/evidence', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${key}`,
          'content-type': 'image/jpeg',
          'x-forwarded-for': '198.51.100.2',
          'x-alarm-reason': reason,
          'x-capture-id': captureId,
          'x-photo-sequence': String(sequence),
        },
        body: bytes,
      }),
    )

  const photos = () =>
    db.evidencePhoto.findMany({
      orderBy: [{ receivedAt: 'asc' }, { captureId: 'asc' }, { sequence: 'asc' }],
    })
  const alarm = (code: string) => db.deviceEvent.findFirstOrThrow({ where: { code }, orderBy: { receivedAt: 'desc' } })
  const deliveries = (kind?: 'message' | 'photo') =>
    db.notificationDelivery.findMany({ where: kind ? { kind } : {}, orderBy: { createdAt: 'asc' } })
  const files = async () =>
    (await readdir(evidenceDir, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name).slice(evidenceDir.length + 1))
      .sort()
  const route = (category: string, telegramEnabled: boolean) =>
    db.notificationRoute.create({ data: { category, telegramEnabled } })

  const clearTables = async () => {
    await db.evidencePhoto.deleteMany()
    await db.deviceEvent.deleteMany()
    await db.telemetryReading.deleteMany()
    await db.notificationDelivery.deleteMany()
    await db.notificationRoute.deleteMany()
    await db.notificationDestination.deleteMany()
    await db.deviceKey.deleteMany()
    await db.deviceComponent.deleteMany()
    await db.safePin.deleteMany()
    await db.smartSafe.deleteMany()
    await db.$executeRaw`SELECT setval('smart_safes_number_seq', 1, false)`
    await db.accountAuditLog.deleteMany()
    await db.session.deleteMany()
    await db.user.updateMany({ data: { createdByUserId: null } })
    await db.user.deleteMany()
  }

  beforeEach(async () => {
    await clearTables()
    if (evidenceDir) await rm(evidenceDir, { recursive: true, force: true })
    evidenceDir = await mkdtemp(join(tmpdir(), 'jagabox-evidence-test-'))
    store = await EvidenceStore.open(evidenceDir, { minFreeBytes: 1 })
    clock = Date.now()
    sentTexts = []
    sentPhotos = []
    notifications = new NotificationService({ db, secrets, telegram, evidence: store, now: () => clock, minGapMs: 0 })
    monitor = new EvidenceMonitor({ db, notifications, now: () => clock })
    app = buildApp()

    const master = await db.user.create({
      data: { name: 'Master', email: 'master@example.com', passwordHash: 'hash', role: 'master' },
    })
    masterId = master.id
    await registerSmartSafe(db, masterId, new Date(clock))
    await db.notificationDestination.create({
      data: {
        id: 1,
        enabled: true,
        chatId: '-1001234567890',
        botTokenCiphertext: secrets.seal('123456789:AAHfakeTokenValueForTestsOnly_123456'),
        botTokenKeyId: secrets.keyId,
        botTokenHint: '3456',
      },
    })
    controllerKey = (await createDeviceKey(db, masterId, 'esp32', new Date(clock))).key.device_key
    cameraKey = (await createDeviceKey(db, masterId, 'esp32_cam', new Date(clock))).key.device_key
  })

  afterAll(async () => {
    await clearTables()
    if (evidenceDir) await rm(evidenceDir, { recursive: true, force: true })
    await db.$disconnect()
  })

  describe('upload and link', () => {
    test('stores the file and row, links the alarm, and sends the photo', async () => {
      expect((await sendEvent('alarm.door_forced')).status).toBe(204)
      const event = await alarm('alarm.door_forced')
      expect(event.evidenceDueAt).toEqual(new Date(clock + 60 * SECOND))

      advance(5 * SECOND)
      expect((await upload()).status).toBe(204)

      const [row, ...rest] = await photos()
      expect(rest).toHaveLength(0)
      expect(row).toMatchObject({
        eventId: event.id,
        reason: 'door_forced',
        captureId: 'cam1:1',
        sequence: 1,
        byteSize: photo.byteLength,
        sha256: new Bun.CryptoHasher('sha256').update(photo).digest('hex'),
        width: 800,
        height: 600,
        capturedAt: null,
        receivedAt: new Date(clock),
      })
      const camera = await db.deviceComponent.findFirstOrThrow({ where: { kind: 'esp32_cam' } })
      expect(row?.componentId).toBe(camera.id)
      expect(await files()).toEqual([row?.storageKey])
      const path = store.pathOf(row?.storageKey ?? '')
      expect((await stat(path)).mode & 0o777).toBe(0o600)
      expect(new Uint8Array(await readFile(path))).toEqual(photo)
      expect((await alarm('alarm.door_forced')).evidenceDueAt).toBeNull()

      const [photoDelivery] = await deliveries('photo')
      expect(photoDelivery).toMatchObject({ category: 'alarm.door_forced', evidenceId: row?.id, status: 'pending' })

      expect(await notifications.processDue()).toBe(2)
      expect(sentTexts).toHaveLength(1)
      expect(sentPhotos).toHaveLength(1)
      expect(sentPhotos[0]?.chatId).toBe('-1001234567890')
      expect(sentPhotos[0]?.caption).toStartWith('📷 SmartSafe · Safe forced open · photo 1\n')
      expect(sentPhotos[0]?.caption).toEndWith(' WIB')
      expect(sentPhotos[0]?.bytes).toEqual(photo)
      expect((await deliveries('photo'))[0]).toMatchObject({ status: 'delivered', errorCode: null })
    })

    test('a photo that arrives first is linked when its alarm arrives', async () => {
      expect((await upload({ reason: 'GUNCANG' })).status).toBe(204)
      expect((await photos())[0]?.eventId).toBeNull()

      advance(10 * SECOND)
      expect((await sendEvent('alarm.shock', { peak_g: 2.5 })).status).toBe(204)
      const event = await alarm('alarm.shock')
      expect((await photos())[0]?.eventId).toBe(event.id)
      expect(event.evidenceDueAt).toBeNull()
      // Already queued when the photo arrived, under the alarm's category.
      expect((await deliveries('photo')).map(({ category }) => category)).toEqual(['motion.unexpected'])
    })

    test('links only the same reason within 60 s', async () => {
      expect((await sendEvent('alarm.shock')).status).toBe(204)
      expect((await upload({ reason: 'PINTU', captureId: 'a' })).status).toBe(204)

      expect((await sendEvent('alarm.access_failed', { method: 'pin' })).status).toBe(204)
      advance(61 * SECOND)
      expect((await upload({ reason: 'AKSES', captureId: 'b' })).status).toBe(204)

      expect((await photos()).map(({ eventId }) => eventId)).toEqual([null, null])
      expect((await alarm('alarm.shock')).evidenceDueAt).not.toBeNull()

      // A photo older than 60 s is not linked by a new alarm either.
      advance(61 * SECOND)
      expect((await sendEvent('alarm.access_failed', { method: 'pin' })).status).toBe(204)
      expect((await photos()).map(({ eventId }) => eventId)).toEqual([null, null])
    })

    test('links the latest matching alarm', async () => {
      expect((await sendEvent('alarm.door_forced')).status).toBe(204)
      const first = await alarm('alarm.door_forced')
      advance(20 * SECOND)
      expect((await sendEvent('alarm.door_forced')).status).toBe(204)
      const second = await alarm('alarm.door_forced')
      expect(second.id).not.toBe(first.id)

      advance(SECOND)
      expect((await upload()).status).toBe(204)
      expect((await photos())[0]?.eventId).toBe(second.id)
      expect((await db.deviceEvent.findUniqueOrThrow({ where: { id: first.id } })).evidenceDueAt).not.toBeNull()
    })

    test('an alarm gets at most 3 photos; the rest stay unlinked and are still sent', async () => {
      expect((await sendEvent('alarm.door_forced')).status).toBe(204)
      const event = await alarm('alarm.door_forced')
      for (const sequence of [1, 2, 3]) {
        advance(SECOND)
        expect((await upload({ captureId: 'c1', sequence })).status).toBe(204)
      }
      advance(SECOND)
      expect((await upload({ captureId: 'c2', sequence: 1 })).status).toBe(204)

      expect((await photos()).map(({ eventId }) => eventId)).toEqual([event.id, event.id, event.id, null])
      expect(await deliveries('photo')).toHaveLength(4)
      expect(await notifications.processDue()).toBe(5)
      expect(sentPhotos.map(({ caption }) => caption.split('\n')[0])).toEqual([
        '📷 SmartSafe · Safe forced open · photo 1',
        '📷 SmartSafe · Safe forced open · photo 2',
        '📷 SmartSafe · Safe forced open · photo 3',
        '📷 SmartSafe · Safe forced open · photo 1',
      ])
    })

    test('a late alarm links at most 3 waiting photos, the newest', async () => {
      for (const captureId of ['a', 'b', 'c', 'd']) {
        expect((await upload({ captureId })).status).toBe(204)
        advance(SECOND)
      }
      expect((await sendEvent('alarm.door_forced')).status).toBe(204)
      const event = await alarm('alarm.door_forced')

      expect((await photos()).map(({ captureId, eventId }) => [captureId, eventId])).toEqual([
        ['a', null],
        ['b', event.id],
        ['c', event.id],
        ['d', event.id],
      ])
      expect(event.evidenceDueAt).toBeNull()
    })

    test('a repeat answers 204 and keeps one row, one file, and one message', async () => {
      expect((await upload()).status).toBe(204)
      advance(SECOND)
      expect((await upload()).status).toBe(204)
      const parallel = await Promise.all(Array.from({ length: 4 }, () => upload({ sequence: 2 })))
      expect(parallel.map(({ status }) => status)).toEqual([204, 204, 204, 204])

      expect((await photos()).map(({ sequence }) => sequence)).toEqual([1, 2])
      expect(await files()).toHaveLength(2)
      expect(await deliveries('photo')).toHaveLength(2)
      expect(await readdir(join(evidenceDir, '.incoming'))).toEqual([])
    })

    test('an unlinked photo is still sent', async () => {
      expect((await upload({ reason: 'AKSES' })).status).toBe(204)
      expect((await photos())[0]?.eventId).toBeNull()
      expect(await notifications.processDue()).toBe(1)
      expect(sentPhotos[0]?.caption).toStartWith('📷 SmartSafe · Access denied (3 failed attempts) · photo 1\n')
    })

    test('a category routed off, or Telegram off, stores the photo and sends nothing', async () => {
      await route('alarm.door_forced', false)
      expect((await upload({ captureId: 'a' })).status).toBe(204)

      await db.notificationDestination.update({ where: { id: 1 }, data: { enabled: false } })
      expect((await upload({ reason: 'GUNCANG', captureId: 'b' })).status).toBe(204)

      expect(await photos()).toHaveLength(2)
      expect(await files()).toHaveLength(2)
      expect(await deliveries()).toHaveLength(0)
    })

    test('the ESP32 key gets 403 and nothing is stored', async () => {
      const response = await upload({}, { key: controllerKey })
      expect(response.status).toBe(403)
      expect(await photos()).toHaveLength(0)
      expect(await files()).toHaveLength(0)
    })

    test('a revoked camera key gets 401', async () => {
      await revokeDeviceKey(db, masterId, 'esp32_cam', new Date(clock))
      expect((await upload()).status).toBe(401)
      expect(await photos()).toHaveLength(0)
    })

    test('a failed transaction leaves no file', async () => {
      // The queue fails inside the transaction, after the file was written and the row inserted.
      const failing = {
        enqueueEvent: async () => {
          throw new Error('queue unavailable')
        },
      } as unknown as NotificationService
      app = createApp().use(
        deviceRoutes({ db, notifications: failing, evidence: store, pinSecrets, trustedProxyIpHeader: 'x-forwarded-for', now: () => clock }),
      )

      expect((await upload()).status).toBe(500)
      expect(await photos()).toHaveLength(0)
      expect(await files()).toHaveLength(0)
      expect(await readdir(join(evidenceDir, '.incoming'))).toEqual([])
    })
  })

  describe('camera.upload_failed', () => {
    test('is raised once when no photo arrives within 60 s', async () => {
      await route('camera.upload_failed', true)
      expect((await sendEvent('alarm.door_forced')).status).toBe(204)
      const due = new Date(clock + 60 * SECOND)

      advance(59 * SECOND)
      expect(await monitor.sweep()).toBe(0)
      advance(2 * SECOND)
      expect(await monitor.sweep()).toBe(1)
      expect(await monitor.sweep()).toBe(0)
      advance(60 * SECOND)
      expect(await monitor.sweep()).toBe(0)

      const camera = await db.deviceComponent.findFirstOrThrow({ where: { kind: 'esp32_cam' } })
      const failures = await db.deviceEvent.findMany({ where: { code: 'camera.upload_failed' } })
      expect(failures).toHaveLength(1)
      expect(failures[0]).toMatchObject({ componentId: camera.id, severity: 'warning', occurredAt: due })
      expect((await alarm('alarm.door_forced')).evidenceDueAt).toBeNull()

      const [message] = await deliveries().then((rows) => rows.filter(({ category }) => category === 'camera.upload_failed'))
      expect(message).toMatchObject({
        kind: 'message',
        detail: 'No photo arrived from the ESP32-CAM within 60 s of the alarm.',
        occurredAt: due,
      })
      expect(await notifications.processDue()).toBe(2)
      expect(sentTexts.at(-1)).toStartWith(
        '🚨 SmartSafe · Camera upload failed\nNo photo arrived from the ESP32-CAM within 60 s of the alarm.\n',
      )
    })

    test('follows the default routing, which is off', async () => {
      expect((await sendEvent('alarm.shock')).status).toBe(204)
      advance(61 * SECOND)
      expect(await monitor.sweep()).toBe(1)
      expect(await db.deviceEvent.count({ where: { code: 'camera.upload_failed' } })).toBe(1)
      expect((await deliveries()).map(({ category }) => category)).toEqual(['motion.unexpected'])
    })

    test('is not raised when a photo arrived', async () => {
      expect((await sendEvent('alarm.access_failed', { method: 'rfid' })).status).toBe(204)
      advance(30 * SECOND)
      expect((await upload({ reason: 'AKSES' })).status).toBe(204)
      advance(31 * SECOND)
      expect(await monitor.sweep()).toBe(0)
      expect(await db.deviceEvent.count({ where: { code: 'camera.upload_failed' } })).toBe(0)
    })

    test('links a photo that was stored alongside its alarm instead of failing', async () => {
      expect((await sendEvent('alarm.door_forced')).status).toBe(204)
      // Stands for a photo that committed while the alarm was being stored, so neither saw the other.
      advance(2 * SECOND)
      expect((await upload()).status).toBe(204)
      const event = await alarm('alarm.door_forced')
      await db.evidencePhoto.updateMany({ data: { eventId: null } })
      await db.deviceEvent.update({ where: { id: event.id }, data: { evidenceDueAt: new Date(clock) } })

      expect(await monitor.sweep()).toBe(0)
      expect((await photos())[0]?.eventId).toBe(event.id)
      expect(await db.deviceEvent.count({ where: { code: 'camera.upload_failed' } })).toBe(0)
    })

    test('is skipped without an active camera key', async () => {
      await revokeDeviceKey(db, masterId, 'esp32_cam', new Date(clock))
      expect((await sendEvent('alarm.door_forced')).status).toBe(204)
      advance(61 * SECOND)
      expect(await monitor.sweep()).toBe(0)
      expect(await db.deviceEvent.count({ where: { code: 'camera.upload_failed' } })).toBe(0)
      // Claimed anyway, so it is not checked again.
      expect((await alarm('alarm.door_forced')).evidenceDueAt).toBeNull()
    })

    test('other events wait for no photo', async () => {
      for (const code of ['alarm.cleared', 'door.opened', 'access.granted']) {
        expect((await sendEvent(code)).status).toBe(204)
      }
      expect(await db.deviceEvent.count({ where: { evidenceDueAt: { not: null } } })).toBe(0)
    })
  })

  describe('photo messages', () => {
    test('fail as photo_unavailable without retry when the file is gone', async () => {
      expect((await upload()).status).toBe(204)
      const [row] = await photos()
      await store.remove(row?.storageKey ?? '')

      expect(await notifications.processDue()).toBe(1)
      expect(sentPhotos).toHaveLength(0)
      expect((await deliveries('photo'))[0]).toMatchObject({
        status: 'failed',
        errorCode: 'photo_unavailable',
        attemptCount: 0,
        nextAttemptAt: null,
      })
    })

    // A disk read error other than a missing file, such as EACCES or EIO.
    const readError = () => Object.assign(new Error(`EIO: i/o error, open '${evidenceDir}/x.jpg'`), { code: 'EIO' })

    test('retry a photo that could not be read, counting the attempt', async () => {
      const logged = spyOn(console, 'error').mockImplementation(() => undefined)
      try {
        expect((await upload()).status).toBe(204)
        spyOn(store, 'read').mockRejectedValueOnce(readError())

        expect(await notifications.processDue()).toBe(1)
        expect(sentPhotos).toHaveLength(0)
        expect((await deliveries('photo'))[0]).toMatchObject({
          status: 'pending',
          errorCode: 'photo_unavailable',
          attemptCount: 1,
          nextAttemptAt: new Date(clock + 5 * SECOND),
        })
        expect(logged.mock.calls).toEqual([['Evidence photo read failed: Error (EIO)']])

        advance(5 * SECOND)
        expect(await notifications.processDue()).toBe(1)
        expect(sentPhotos).toHaveLength(1)
        expect(sentPhotos[0]?.bytes).toEqual(photo)
        expect((await deliveries('photo'))[0]).toMatchObject({ status: 'delivered', errorCode: null, attemptCount: 2 })
      } finally {
        logged.mockRestore()
      }
    })

    test('fail as photo_unavailable once a photo stays unreadable past the retries', async () => {
      const logged = spyOn(console, 'error').mockImplementation(() => undefined)
      try {
        expect((await upload()).status).toBe(204)
        spyOn(store, 'read').mockRejectedValue(readError())

        for (const delay of [5, 30, 120]) {
          expect(await notifications.processDue()).toBe(1)
          expect((await deliveries('photo'))[0]).toMatchObject({ status: 'pending', errorCode: 'photo_unavailable' })
          advance(delay * SECOND)
        }
        expect(await notifications.processDue()).toBe(1)

        expect(sentPhotos).toHaveLength(0)
        expect((await deliveries('photo'))[0]).toMatchObject({
          status: 'failed',
          errorCode: 'photo_unavailable',
          attemptCount: 4,
          nextAttemptAt: null,
        })
        expect(await db.notificationDelivery.count({ where: { status: 'pending' } })).toBe(0)
        // Never claimed again.
        advance(10 * 60 * SECOND)
        expect(await notifications.processDue()).toBe(0)
        // The log carries the error name and code, never the path in the message.
        expect(logged.mock.calls.flat().some((line) => String(line).includes(evidenceDir))).toBe(false)
      } finally {
        logged.mockRestore()
      }
    })

    test('fail as photo_unavailable when the photo row is gone', async () => {
      expect((await upload()).status).toBe(204)
      await db.evidencePhoto.deleteMany()

      const [delivery] = await deliveries('photo')
      expect(delivery?.evidenceId).toBeNull()
      expect(await notifications.processDue()).toBe(1)
      expect(sentPhotos).toHaveLength(0)
      expect((await deliveries('photo'))[0]).toMatchObject({ status: 'failed', errorCode: 'photo_unavailable' })
    })
  })

  test('Diagnostics reports the last photo and the last upload failure', async () => {
    const read = async () => (await getDeviceConnection(db, { includeProvisioning: false, now: new Date(clock) })).diagnostics
    expect(await read()).toMatchObject({ last_photo_at: null, last_photo_failed_at: null })

    expect((await upload()).status).toBe(204)
    const photoAt = new Date(clock).toISOString()
    expect(await read()).toMatchObject({ last_photo_at: photoAt, last_photo_failed_at: null })

    advance(5 * 60 * SECOND)
    expect((await sendEvent('alarm.shock')).status).toBe(204)
    advance(61 * SECOND)
    expect(await monitor.sweep()).toBe(1)
    expect(await read()).toMatchObject({ last_photo_at: photoAt, last_photo_failed_at: new Date(clock).toISOString() })
  })

  test('cleanup removes photos older than 90 days with their files', async () => {
    expect((await upload({ captureId: 'old' })).status).toBe(204)
    expect((await upload({ captureId: 'recent' })).status).toBe(204)
    const [old, recent] = await photos()
    await db.evidencePhoto.update({ where: { id: old?.id }, data: { receivedAt: new Date(clock - 91 * DAY_MS) } })
    await db.evidencePhoto.update({ where: { id: recent?.id }, data: { receivedAt: new Date(clock - 89 * DAY_MS) } })
    // A file already gone does not stop its row from going.
    expect((await upload({ captureId: 'gone' })).status).toBe(204)
    const goneRow = await db.evidencePhoto.findFirstOrThrow({ where: { captureId: 'gone' } })
    await db.evidencePhoto.update({ where: { id: goneRow.id }, data: { receivedAt: new Date(clock - 100 * DAY_MS) } })
    await store.remove(goneRow.storageKey)

    // Without the store, photos are left alone.
    expect(await deleteExpiredRecords(db, new Date(clock))).toMatchObject({ photos: 0 })
    expect(await deleteExpiredRecords(db, new Date(clock), store)).toMatchObject({ photos: 2 })

    expect((await photos()).map(({ id }) => id)).toEqual([recent?.id])
    expect(await files()).toEqual([recent?.storageKey])
    // The photo message keeps its row, without the photo.
    expect((await deliveries('photo')).every(({ evidenceId }) => evidenceId === null || evidenceId === recent?.id)).toBe(true)
  })
})
