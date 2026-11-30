// Runs against a real PostgreSQL database. See the note at the top of routes/auth.test.ts.
// Covers the heartbeat and telemetry state, the Offline sweep, and their Telegram messages.
// Telegram is replaced by a fake client, so nothing leaves the machine.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import { EvidenceStore } from '../lib/evidence-store'
import { SAFE_PIN_PURPOSE } from '../lib/safe-pin'
import { createSecretBox } from '../lib/secret-box'
import type { TelegramClient } from '../lib/telegram'
import { deviceRoutes } from '../routes/device'
import { deleteExpiredRecords } from './cleanup'
import { createDeviceKey, getDeviceConnection, registerSmartSafe, revokeDeviceKey, rotateDeviceKey } from './device-registry'
import { ConnectivityMonitor } from './device-telemetry'
import { NotificationService } from './notifications'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

const SECOND = 1000
const DAY_MS = 24 * 60 * 60 * SECOND

describe.skipIf(!usableDatabase)('heartbeat, telemetry, and connectivity', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const secrets = createSecretBox(new Uint8Array(32).fill(7), 'telegram-bot-token')
  const pinSecrets = createSecretBox(new Uint8Array(32).fill(7), SAFE_PIN_PURPOSE)

  let clock = Date.now()
  let sent: string[] = []
  let masterId = ''

  const telegram: TelegramClient = {
    getMe: async () => ({ ok: true, value: { username: 'smartsafe_bot' } }),
    sendMessage: async (_token, _chat, text) => {
      sent.push(text)
      return { ok: true, value: { messageId: 1 } }
    },
    sendPhoto: async () => ({ ok: true, value: { messageId: 1 } }),
  }
  const notifications = new NotificationService({ db, secrets, telegram, now: () => clock, minGapMs: 0 })

  const buildApp = () =>
    createApp().use(deviceRoutes({ db, notifications, evidence: new EvidenceStore(join(tmpdir(), 'jagabox-unused-evidence')), pinSecrets, trustedProxyIpHeader: 'x-forwarded-for', now: () => clock }))
  let app = buildApp()
  // Built per test, after the clock is set, so its startup grace starts there.
  let monitor = new ConnectivityMonitor({ db, notifications, now: () => clock })

  const post = (path: string, key: string, body: unknown) =>
    app.handle(
      new Request(`http://localhost/api/v1/device/${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.1' },
        body: JSON.stringify(body),
      }),
    )
  const heartbeat = (key: string, body: unknown = { firmware_version: '1.0.0', rssi_dbm: -61 }) =>
    post('heartbeat', key, body)
  const telemetry = (key: string, body: Record<string, unknown> = {}) =>
    post('telemetry', key, { temperature_c: 27.4, humidity_pct: 58, door: 'closed', lock: 'locked', ...body })

  const keyFor = async (kind: 'esp32' | 'esp32_cam') =>
    (await createDeviceKey(db, masterId, kind, new Date(clock))).key.device_key

  const configureTelegram = (enabled = true) =>
    db.notificationDestination.create({
      data: {
        id: 1,
        enabled,
        chatId: '-1001234567890',
        botTokenCiphertext: secrets.seal('123456789:AAHfakeTokenValueForTestsOnly_123456'),
        botTokenKeyId: secrets.keyId,
        botTokenHint: '3456',
      },
    })

  const queued = () =>
    db.notificationDelivery.findMany({
      where: { category: 'device.connectivity' },
      orderBy: { createdAt: 'asc' },
      select: { detail: true, occurredAt: true },
    })

  const component = (kind: 'esp32' | 'esp32_cam') => db.deviceComponent.findFirstOrThrow({ where: { kind } })

  const statusOf = async (kind: 'esp32' | 'esp32_cam') =>
    (await getDeviceConnection(db, { includeProvisioning: false, now: new Date(clock) })).components.find(
      (entry) => entry.kind === kind,
    )?.status

  const advance = (ms: number) => {
    clock += ms
  }

  const clearTables = async () => {
    await db.evidencePhoto.deleteMany()
    await db.telemetryReading.deleteMany()
    await db.deviceEvent.deleteMany()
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
    clock = Date.now()
    sent = []
    app = buildApp()
    // Past the startup grace, except in the test that checks it.
    monitor = new ConnectivityMonitor({ db, notifications, now: () => clock })
    advance(120 * SECOND)
    const master = await db.user.create({
      data: { name: 'Master', email: 'master@example.com', passwordHash: 'hash', role: 'master' },
    })
    masterId = master.id
    await registerSmartSafe(db, masterId, new Date(clock))
    await configureTelegram()
  })

  afterAll(async () => {
    await clearTables()
    await db.$disconnect()
  })

  describe('heartbeat', () => {
    test('stores the heartbeat and puts the board online without a message', async () => {
      const key = await keyFor('esp32')
      const response = await heartbeat(key, { firmware_version: '1.2.0', rssi_dbm: -70, uptime_s: 12, applied_config_version: 0 })

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ config_version: 0 })
      expect(await component('esp32')).toMatchObject({
        lastSeenAt: new Date(clock),
        firmwareVersion: '1.2.0',
        rssiDbm: -70,
        connectivity: 'online',
      })
      expect(await statusOf('esp32')).toBe('online')
      expect(await queued()).toEqual([])
    })

    test('a revoked or unknown key gets 401 and changes nothing', async () => {
      const key = await keyFor('esp32')
      await revokeDeviceKey(db, masterId, 'esp32', new Date(clock))

      expect((await heartbeat(key)).status).toBe(401)
      expect((await telemetry(key)).status).toBe(401)
      expect((await heartbeat(`jbx_dev_${'C'.repeat(43)}`)).status).toBe(401)
      expect(await component('esp32')).toMatchObject({ lastSeenAt: null, connectivity: 'not_connected' })
      expect(await db.telemetryReading.count()).toBe(0)
    })
  })

  describe('Offline and back online', () => {
    test('90 s of silence sends one offline message, and the next heartbeat one reconnect', async () => {
      const key = await keyFor('esp32')
      await heartbeat(key)
      const lastSeen = clock

      advance(90 * SECOND)
      expect(await monitor.sweep()).toBe(0)
      expect(await statusOf('esp32')).toBe('online')

      advance(1 * SECOND)
      expect(await monitor.sweep()).toBe(1)
      for (let sweep = 0; sweep < 5; sweep += 1) {
        advance(15 * SECOND)
        expect(await monitor.sweep()).toBe(0)
      }
      expect(await statusOf('esp32')).toBe('offline')
      expect(await queued()).toEqual([
        {
          detail: 'ESP32 Controller went offline (no heartbeat for 90 s).',
          occurredAt: new Date(lastSeen + 90 * SECOND),
        },
      ])

      await heartbeat(key)
      const reconnectedAt = clock
      await heartbeat(key)
      expect(await statusOf('esp32')).toBe('online')
      expect((await queued())[1]).toEqual({ detail: 'ESP32 Controller is back online.', occurredAt: new Date(reconnectedAt) })
      expect(await queued()).toHaveLength(2)

      expect(await notifications.processDue()).toBe(2)
      expect(sent[0]).toStartWith('🚨 SmartSafe · Device offline / reconnected\nESP32 Controller went offline (no heartbeat for 90 s).\n')
      expect(sent[1]).toStartWith('🚨 SmartSafe · Device offline / reconnected\nESP32 Controller is back online.\n')
    })

    test('parallel heartbeats after Offline send one reconnect', async () => {
      const key = await keyFor('esp32')
      await heartbeat(key)
      advance(91 * SECOND)
      await monitor.sweep()
      advance(1 * SECOND)

      const statuses = await Promise.all([heartbeat(key), heartbeat(key), heartbeat(key)])
      expect(statuses.map((response) => response.status)).toEqual([200, 200, 200])
      expect((await queued()).map(({ detail }) => detail)).toEqual([
        'ESP32 Controller went offline (no heartbeat for 90 s).',
        'ESP32 Controller is back online.',
      ])
    })

    test('a board that never sent a heartbeat is never Offline', async () => {
      await keyFor('esp32')
      advance(10 * 60 * SECOND)
      expect(await monitor.sweep()).toBe(0)
      expect(await statusOf('esp32')).toBe('not_connected')
      expect(await queued()).toEqual([])
    })

    test('after a Revoke the board is not connected and sends nothing', async () => {
      const key = await keyFor('esp32')
      await heartbeat(key)
      await revokeDeviceKey(db, masterId, 'esp32', new Date(clock))
      expect(await statusOf('esp32')).toBe('not_connected')

      advance(5 * 60 * SECOND)
      expect(await monitor.sweep()).toBe(0)
      expect((await component('esp32')).connectivity).toBe('not_connected')

      // Replacing the board: its first heartbeat with the new key is not a reconnect.
      const newKey = await keyFor('esp32')
      expect(await statusOf('esp32')).toBe('not_connected')
      advance(5 * 60 * SECOND)
      expect(await monitor.sweep()).toBe(0)
      await heartbeat(newKey)
      expect(await statusOf('esp32')).toBe('online')
      expect(await queued()).toEqual([])
    })

    test('a Revoke while Offline does not lead to a reconnect message', async () => {
      const key = await keyFor('esp32')
      await heartbeat(key)
      advance(91 * SECOND)
      expect(await monitor.sweep()).toBe(1)

      await revokeDeviceKey(db, masterId, 'esp32', new Date(clock))
      await heartbeat(await keyFor('esp32'))
      expect((await queued()).map(({ detail }) => detail)).toEqual([
        'ESP32 Controller went offline (no heartbeat for 90 s).',
      ])
    })

    test('after a Rotate the board goes Offline once 90 s pass, then reconnects with the new key', async () => {
      const key = await keyFor('esp32')
      await heartbeat(key)
      const rotated = (await rotateDeviceKey(db, masterId, 'esp32', new Date(clock))).key.device_key
      expect(await statusOf('esp32')).toBe('online')
      expect((await heartbeat(key)).status).toBe(401)

      advance(91 * SECOND)
      expect(await monitor.sweep()).toBe(1)
      expect(await statusOf('esp32')).toBe('offline')

      advance(1 * SECOND)
      await heartbeat(rotated)
      expect((await queued()).map(({ detail }) => detail)).toEqual([
        'ESP32 Controller went offline (no heartbeat for 90 s).',
        'ESP32 Controller is back online.',
      ])
    })

    test('both boards notify separately', async () => {
      const controller = await keyFor('esp32')
      const camera = await keyFor('esp32_cam')
      await heartbeat(controller)
      await heartbeat(camera)

      advance(91 * SECOND)
      expect(await monitor.sweep()).toBe(2)
      await heartbeat(camera)

      expect((await queued()).map(({ detail }) => detail).sort()).toEqual([
        'ESP32 Controller went offline (no heartbeat for 90 s).',
        'ESP32-CAM is back online.',
        'ESP32-CAM went offline (no heartbeat for 90 s).',
      ])
    })

    test('the sweep waits 90 s after the API starts', async () => {
      const key = await keyFor('esp32')
      await heartbeat(key)
      advance(10 * 60 * SECOND)
      const restarted = new ConnectivityMonitor({ db, notifications, now: () => clock })

      advance(89 * SECOND)
      expect(await restarted.sweep()).toBe(0)
      expect((await component('esp32')).connectivity).toBe('online')

      advance(1 * SECOND)
      expect(await restarted.sweep()).toBe(1)
    })

    test('routing Off queues nothing, but the board still goes Offline', async () => {
      await db.notificationRoute.create({ data: { category: 'device.connectivity', telegramEnabled: false } })
      const key = await keyFor('esp32')
      await heartbeat(key)

      advance(91 * SECOND)
      expect(await monitor.sweep()).toBe(1)
      expect((await component('esp32')).connectivity).toBe('offline')
      await heartbeat(key)
      expect(await queued()).toEqual([])
    })

    test('Telegram turned off queues nothing', async () => {
      await db.notificationDestination.update({ where: { id: 1 }, data: { enabled: false } })
      const key = await keyFor('esp32')
      await heartbeat(key)

      advance(91 * SECOND)
      expect(await monitor.sweep()).toBe(1)
      await heartbeat(key)
      expect(await queued()).toEqual([])
    })
  })

  describe('telemetry', () => {
    test('a reading without occurred_at is stored with received_at only', async () => {
      const key = await keyFor('esp32')
      const response = await telemetry(key)

      expect(response.status).toBe(204)
      const row = await db.telemetryReading.findFirstOrThrow()
      expect(row).toMatchObject({
        componentId: (await component('esp32')).id,
        occurredAt: null,
        receivedAt: new Date(clock),
        temperatureC: 27.4,
        humidityPct: 58,
        doorState: 'closed',
        lockState: 'locked',
      })
    })

    test('the camera gets 403 and stores nothing', async () => {
      const key = await keyFor('esp32_cam')
      expect((await telemetry(key)).status).toBe(403)
      expect(await db.telemetryReading.count()).toBe(0)
    })

    test('Diagnostics reports the latest reading as facts, for a Member too', async () => {
      const key = await keyFor('esp32')
      const read = async () => (await getDeviceConnection(db, { includeProvisioning: false, now: new Date(clock) })).diagnostics

      const otherFacts = { last_photo_at: null, last_photo_failed_at: null, pin_in_sync: null }
      expect(await read()).toEqual({ last_telemetry_at: null, sensors_reporting: null, device_clock_synced: null, ...otherFacts })

      await telemetry(key, { occurred_at: new Date(clock - 2 * SECOND).toISOString() })
      expect(await read()).toEqual({
        last_telemetry_at: new Date(clock).toISOString(),
        sensors_reporting: true,
        device_clock_synced: true,
        ...otherFacts,
      })

      advance(60 * SECOND)
      await telemetry(key, { humidity_pct: null })
      expect(await read()).toEqual({
        last_telemetry_at: new Date(clock).toISOString(),
        sensors_reporting: false,
        device_clock_synced: false,
        ...otherFacts,
      })
    })

    test('cleanup removes readings older than 90 days', async () => {
      const componentId = (await component('esp32')).id
      const reading = (receivedAt: Date) =>
        db.telemetryReading.create({ data: { componentId, receivedAt, doorState: 'closed', lockState: 'locked' } })
      await reading(new Date(clock - 91 * DAY_MS))
      const recent = await reading(new Date(clock - 89 * DAY_MS))

      expect(await deleteExpiredRecords(db, new Date(clock))).toMatchObject({ telemetry: 1 })
      expect((await db.telemetryReading.findFirstOrThrow()).id).toBe(recent.id)
    })
  })
})
