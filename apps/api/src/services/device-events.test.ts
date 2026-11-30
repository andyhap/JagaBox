// Runs against a real PostgreSQL database. See the note at the top of routes/auth.test.ts.
// Covers device events, their Telegram mapping, the server-side temperature and humidity
// alerts, the connectivity event rows, and event retention. Telegram is replaced by a fake
// client, so nothing leaves the machine.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import { EvidenceStore } from '../lib/evidence-store'
import { DEVICE_EVENT_CODES } from '../lib/event-catalogue'
import { SAFE_PIN_PURPOSE } from '../lib/safe-pin'
import { createSecretBox } from '../lib/secret-box'
import type { TelegramClient } from '../lib/telegram'
import { deviceRoutes } from '../routes/device'
import { deleteExpiredRecords } from './cleanup'
import { createDeviceKey, registerSmartSafe } from './device-registry'
import { ConnectivityMonitor } from './device-telemetry'
import { NotificationService } from './notifications'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

const SECOND = 1000
const MINUTE = 60 * SECOND
const DAY_MS = 24 * 60 * MINUTE

describe.skipIf(!usableDatabase)('device events and environment alerts', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const secrets = createSecretBox(new Uint8Array(32).fill(7), 'telegram-bot-token')
  const pinSecrets = createSecretBox(new Uint8Array(32).fill(7), SAFE_PIN_PURPOSE)

  let clock = Date.now()
  let sent: string[] = []
  let masterId = ''
  let controllerKey = ''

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

  const post = (path: string, body: unknown, key = controllerKey) =>
    app.handle(
      new Request(`http://localhost/api/v1/device/${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'x-forwarded-for': '198.51.100.1' },
        body: JSON.stringify(body),
      }),
    )
  let eventCounter = 0
  const sendEvent = (code: string, extra: Record<string, unknown> = {}) =>
    post('events', { event_id: `boot1:${(eventCounter += 1)}`, code, ...extra })
  const telemetry = (reading: { temperature_c?: number | null; humidity_pct?: number | null }) =>
    post('telemetry', { temperature_c: 27, humidity_pct: 50, door: 'closed', lock: 'locked', ...reading })

  const advance = (ms: number) => {
    clock += ms
  }
  /** One reading per minute, the first one now. */
  const readings = async (values: { temperature_c?: number | null; humidity_pct?: number | null }[]) => {
    for (const [index, reading] of values.entries()) {
      if (index > 0) advance(MINUTE)
      expect((await telemetry(reading)).status).toBe(204)
    }
  }

  const keyFor = async (kind: 'esp32' | 'esp32_cam') =>
    (await createDeviceKey(db, masterId, kind, new Date(clock))).key.device_key
  const component = (kind: 'esp32' | 'esp32_cam') => db.deviceComponent.findFirstOrThrow({ where: { kind } })

  const events = () =>
    db.deviceEvent.findMany({
      orderBy: [{ receivedAt: 'asc' }, { code: 'asc' }],
      select: { componentId: true, deviceEventId: true, code: true, severity: true, payload: true, occurredAt: true, receivedAt: true },
    })
  const eventCodes = async () => (await events()).map(({ code }) => code)
  const queued = (category?: string) =>
    db.notificationDelivery.findMany({
      where: category ? { category } : {},
      orderBy: { createdAt: 'asc' },
      select: { category: true, detail: true, occurredAt: true },
    })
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
    clock = Date.now()
    sent = []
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
    controllerKey = await keyFor('esp32')
  })

  afterAll(async () => {
    await clearTables()
    await db.$disconnect()
  })

  describe('device events', () => {
    test('stores every catalogue code with its severity and allowed payload', async () => {
      const payloads: Record<string, unknown> = {
        'access.denied': { method: 'pin', pin: '1234' },
        'alarm.access_failed': { method: 'rfid', uid: '04A1B2C3' },
        'alarm.shock': { peak_g: 3.2 },
        'alarm.cleared': { method: 'rfid' },
        'door.opened': { method: 'pin' },
      }
      for (const code of DEVICE_EVENT_CODES) {
        const response = await post('events', { event_id: `id-${code}`, code, payload: payloads[code] })
        expect(response.status).toBe(204)
      }

      const componentId = (await component('esp32')).id
      const stored = (await events()).map(({ code, severity, payload, deviceEventId, componentId: owner }) => ({
        code,
        severity,
        payload,
        deviceEventId,
        owner,
      }))
      expect<unknown>(stored).toEqual(
        [
          { code: 'access.denied', severity: 'warning', payload: { method: 'pin' } },
          { code: 'access.granted', severity: 'info', payload: null },
          { code: 'alarm.access_failed', severity: 'critical', payload: { method: 'rfid' } },
          { code: 'alarm.cleared', severity: 'info', payload: { method: 'rfid' } },
          { code: 'alarm.door_forced', severity: 'critical', payload: null },
          { code: 'alarm.shock', severity: 'critical', payload: { peak_g: 3.2 } },
          { code: 'door.closed', severity: 'info', payload: null },
          { code: 'door.opened', severity: 'info', payload: null },
        ].map((row) => ({ ...row, deviceEventId: `id-${row.code}`, owner: componentId })),
      )
      for (const row of await events()) {
        expect(row.receivedAt).toEqual(new Date(clock))
        expect(row.occurredAt).toBeNull()
      }
    })

    test('a repeated event is stored once and queues one message', async () => {
      const body = { event_id: '01JDX3Z7K8Q2M5N4P6R8S0T2V4', code: 'alarm.door_forced' }
      expect((await post('events', body)).status).toBe(204)
      advance(5 * SECOND)
      expect((await post('events', body)).status).toBe(204)
      // A repeat with another code is still the same event.
      expect((await post('events', { ...body, code: 'alarm.shock' })).status).toBe(204)

      expect(await eventCodes()).toEqual(['alarm.door_forced'])
      expect(await queued()).toHaveLength(1)
    })

    test('parallel repeats are stored once and queue one message', async () => {
      const body = { event_id: 'boot3:17', code: 'alarm.shock', payload: { peak_g: 4 } }
      const responses = await Promise.all(Array.from({ length: 5 }, () => post('events', body)))

      expect(responses.map(({ status }) => status)).toEqual([204, 204, 204, 204, 204])
      expect(await eventCodes()).toEqual(['alarm.shock'])
      expect(await queued()).toHaveLength(1)
    })

    test('only mapped events queue a message, with the default routing', async () => {
      const start = clock
      for (const code of DEVICE_EVENT_CODES) {
        await sendEvent(code, code === 'access.denied' ? { payload: { method: 'rfid' } } : {})
        advance(SECOND)
      }

      // In catalogue order; door.state_changed is Off by default.
      expect(await queued()).toEqual([
        { category: 'access.denied', detail: 'Alarm after 3 failed attempts.', occurredAt: new Date(start + 2 * SECOND) },
        { category: 'alarm.door_forced', detail: 'Door opened while the safe was locked.', occurredAt: new Date(start + 3 * SECOND) },
        { category: 'motion.unexpected', detail: 'Shock detected while the safe was locked.', occurredAt: new Date(start + 4 * SECOND) },
      ])

      expect(await notifications.processDue()).toBe(3)
      expect(sent[1]).toStartWith('🚨 SmartSafe · Safe forced open\nDoor opened while the safe was locked.\n')
    })

    test('door events queue once door.state_changed is routed to Telegram', async () => {
      await route('door.state_changed', true)
      await sendEvent('door.opened')
      advance(SECOND)
      await sendEvent('door.closed')

      expect((await queued()).map(({ detail }) => detail)).toEqual(['Door opened.', 'Door closed.'])
    })

    test('the routing switches and a disabled Telegram stop the message, not the event', async () => {
      await route('alarm.door_forced', false)
      await sendEvent('alarm.door_forced')
      expect(await queued()).toEqual([])

      await db.notificationDestination.update({ where: { id: 1 }, data: { enabled: false } })
      await sendEvent('alarm.shock')
      await sendEvent('alarm.access_failed', { payload: { method: 'pin' } })

      expect(await eventCodes()).toEqual(['alarm.access_failed', 'alarm.door_forced', 'alarm.shock'])
      expect(await queued()).toEqual([])
    })

    test('access.denied never queues a message, even three in a row', async () => {
      for (const method of ['rfid', 'pin', 'pin']) {
        await sendEvent('access.denied', { payload: { method } })
      }
      expect(await db.deviceEvent.count({ where: { code: 'access.denied' } })).toBe(3)
      expect(await queued()).toEqual([])

      await sendEvent('alarm.access_failed', { payload: { method: 'pin' } })
      expect(await queued()).toEqual([
        { category: 'access.denied', detail: 'Alarm after 3 failed attempts. Last attempt: wrong PIN.', occurredAt: new Date(clock) },
      ])
    })

    test('keeps a plausible device time and stores an implausible one as null', async () => {
      const deviceTime = new Date(clock - 3 * SECOND)
      await sendEvent('alarm.door_forced', { occurred_at: deviceTime.toISOString() })
      advance(SECOND)
      await sendEvent('alarm.shock', { occurred_at: new Date(clock + 6 * MINUTE).toISOString() })
      const shockAt = clock
      advance(SECOND)
      await sendEvent('alarm.access_failed', { occurred_at: '2025-12-31T23:59:59Z' })

      expect((await events()).map(({ code, occurredAt }) => ({ code, occurredAt }))).toEqual([
        { code: 'alarm.door_forced', occurredAt: deviceTime },
        { code: 'alarm.shock', occurredAt: null },
        { code: 'alarm.access_failed', occurredAt: null },
      ])
      // The message falls back to received_at.
      expect((await queued()).map(({ category, occurredAt }) => ({ category, occurredAt }))).toEqual([
        { category: 'alarm.door_forced', occurredAt: deviceTime },
        { category: 'motion.unexpected', occurredAt: new Date(shockAt) },
        { category: 'access.denied', occurredAt: new Date(clock) },
      ])
    })

    test('the camera gets 403 and stores nothing', async () => {
      const response = await post('events', { event_id: 'x', code: 'alarm.shock' }, await keyFor('esp32_cam'))
      expect(response.status).toBe(403)
      expect(await db.deviceEvent.count()).toBe(0)
    })

    test('cleanup removes events older than 365 days', async () => {
      const componentId = (await component('esp32')).id
      const event = (receivedAt: Date) =>
        db.deviceEvent.create({ data: { componentId, code: 'door.opened', severity: 'info', receivedAt } })
      await event(new Date(clock - 366 * DAY_MS))
      const recent = await event(new Date(clock - 364 * DAY_MS))

      expect(await deleteExpiredRecords(db, new Date(clock))).toMatchObject({ events: 1 })
      expect((await db.deviceEvent.findFirstOrThrow()).id).toBe(recent.id)
    })
  })

  describe('temperature', () => {
    const alerts = () => queued('environment.threshold')

    test('two readings in a row above 45 °C notify once', async () => {
      await readings([{ temperature_c: 46 }])
      expect(await alerts()).toEqual([])

      advance(MINUTE)
      await readings([{ temperature_c: 46.24 }])
      const firedAt = new Date(clock)
      expect(await alerts()).toEqual([
        { category: 'environment.threshold', detail: 'Temperature 46.2 °C, above 45 °C for 2 readings.', occurredAt: firedAt },
      ])
      expect(await events()).toEqual([
        {
          componentId: (await component('esp32')).id,
          deviceEventId: null,
          code: 'environment.temperature_high',
          severity: 'warning',
          payload: null,
          occurredAt: firedAt,
          receivedAt: firedAt,
        },
      ])
      expect((await component('esp32')).temperatureAlertedAt).toEqual(firedAt)

      // Still high, or between the limits: no repeat.
      advance(MINUTE)
      await readings([{ temperature_c: 50 }, { temperature_c: 47 }, { temperature_c: 42 }, { temperature_c: 40 }, { temperature_c: 46 }, { temperature_c: 46 }])
      expect(await alerts()).toHaveLength(1)
      expect(await eventCodes()).toEqual(['environment.temperature_high'])

      expect(await notifications.processDue()).toBe(1)
      expect(sent[0]).toStartWith('🚨 SmartSafe · Temperature / humidity alert\nTemperature 46.2 °C, above 45 °C for 2 readings.\n')
    })

    test('a reading below 40 °C re-arms the alert', async () => {
      await readings([{ temperature_c: 46 }, { temperature_c: 46 }])
      advance(MINUTE)
      await readings([{ temperature_c: 39.9 }])
      expect((await component('esp32')).temperatureAlertedAt).toBeNull()

      advance(MINUTE)
      await readings([{ temperature_c: 47 }])
      expect(await alerts()).toHaveLength(1)
      advance(MINUTE)
      await readings([{ temperature_c: 47 }])
      expect((await alerts()).map(({ detail }) => detail)).toEqual([
        'Temperature 46 °C, above 45 °C for 2 readings.',
        'Temperature 47 °C, above 45 °C for 2 readings.',
      ])
    })

    test('45 °C exactly, or a reading at or below it in between, breaks the run', async () => {
      await readings([{ temperature_c: 46 }, { temperature_c: 45 }, { temperature_c: 46 }, { temperature_c: 44 }, { temperature_c: 46 }])
      expect(await alerts()).toEqual([])
    })

    test('a null reading is skipped, but a gap over 3 min between valid readings breaks the run', async () => {
      // One null in between: the valid readings are 2 min apart, so the run holds.
      await readings([{ temperature_c: 46 }, { temperature_c: null }, { temperature_c: 46 }])
      expect(await alerts()).toHaveLength(1)

      advance(MINUTE)
      await readings([{ temperature_c: 30 }])
      advance(MINUTE)
      // Nulls for more than 3 min break the run.
      await readings([{ temperature_c: 46 }, { temperature_c: null }, { temperature_c: null }, { temperature_c: null }, { temperature_c: 46 }])
      expect(await alerts()).toHaveLength(1)

      // So does silence: 3 min 1 s without a reading.
      advance(3 * MINUTE + SECOND)
      await readings([{ temperature_c: 46 }])
      expect(await alerts()).toHaveLength(1)

      // Exactly 3 min is still a run.
      advance(3 * MINUTE)
      await readings([{ temperature_c: 46 }])
      expect(await alerts()).toHaveLength(2)
    })

    test('parallel readings above the limit notify once', async () => {
      await readings([{ temperature_c: 46 }])
      advance(MINUTE)
      const responses = await Promise.all(Array.from({ length: 4 }, () => telemetry({ temperature_c: 46 })))

      expect(responses.map(({ status }) => status)).toEqual([204, 204, 204, 204])
      expect(await alerts()).toHaveLength(1)
      expect(await eventCodes()).toEqual(['environment.temperature_high'])
    })

    test('routing Off queues nothing, but the event is stored and the alert stays claimed', async () => {
      await route('environment.threshold', false)
      await readings([{ temperature_c: 46 }, { temperature_c: 46 }, { temperature_c: 46 }])

      expect(await alerts()).toEqual([])
      expect(await eventCodes()).toEqual(['environment.temperature_high'])
      expect((await component('esp32')).temperatureAlertedAt).not.toBeNull()
    })

    test('Telegram turned off queues nothing, but the event is stored', async () => {
      await db.notificationDestination.update({ where: { id: 1 }, data: { enabled: false } })
      await readings([{ temperature_c: 46 }, { temperature_c: 46 }])

      expect(await alerts()).toEqual([])
      expect(await eventCodes()).toEqual(['environment.temperature_high'])
    })
  })

  describe('humidity', () => {
    const alerts = () => queued('environment.threshold')
    const minutes = (count: number, humidity_pct: number | null) =>
      Array.from({ length: count }, () => ({ humidity_pct }))

    test('above 80 % for 59 minutes sends nothing; for 60 minutes, one message', async () => {
      // 60 readings one minute apart span 59 minutes.
      await readings(minutes(60, 85))
      expect(await alerts()).toEqual([])

      advance(MINUTE)
      await readings([{ humidity_pct: 82.04 }])
      const firedAt = new Date(clock)
      expect(await alerts()).toEqual([
        { category: 'environment.threshold', detail: 'Humidity 82 % RH, above 80 % for 1 hour.', occurredAt: firedAt },
      ])
      expect(await events()).toEqual([
        expect.objectContaining({ code: 'environment.humidity_high', severity: 'warning', deviceEventId: null, receivedAt: firedAt }),
      ])

      // Still high, or between the limits: no repeat.
      advance(MINUTE)
      await readings([...minutes(5, 90), ...minutes(5, 75), ...minutes(61, 85)])
      expect(await alerts()).toHaveLength(1)
    })

    test('a reading below 75 % re-arms the alert, and the next hour notifies again', async () => {
      await readings(minutes(61, 85))
      expect(await alerts()).toHaveLength(1)

      advance(MINUTE)
      await readings([{ humidity_pct: 74.9 }])
      expect((await component('esp32')).humidityAlertedAt).toBeNull()

      advance(MINUTE)
      await readings(minutes(60, 85))
      expect(await alerts()).toHaveLength(1)
      advance(MINUTE)
      await readings([{ humidity_pct: 85 }])
      expect(await alerts()).toHaveLength(2)
    })

    test('a gap over 3 min, or a reading at 80 %, starts the hour again', async () => {
      await readings(minutes(30, 85))
      advance(3 * MINUTE + SECOND)
      await readings(minutes(60, 85))
      expect(await alerts()).toEqual([])

      advance(MINUTE)
      await readings([{ humidity_pct: 80 }])
      advance(MINUTE)
      await readings(minutes(60, 85))
      expect(await alerts()).toEqual([])

      advance(MINUTE)
      await readings([{ humidity_pct: 85 }])
      expect(await alerts()).toHaveLength(1)
    })

    test('null readings are skipped while the gaps stay within 3 min', async () => {
      const values = Array.from({ length: 61 }, (_, index) => ({ humidity_pct: index % 2 === 1 ? null : 85 }))
      await readings(values)
      expect(await alerts()).toHaveLength(1)
    })
  })

  describe('connectivity events', () => {
    test('going Offline and coming back write device.offline and device.online rows', async () => {
      const monitor = new ConnectivityMonitor({ db, notifications, now: () => clock })
      advance(120 * SECOND)
      const camera = await keyFor('esp32_cam')
      await post('heartbeat', { firmware_version: '1.0.0', rssi_dbm: -61 }, camera)
      const lastSeen = clock

      advance(91 * SECOND)
      expect(await monitor.sweep()).toBe(1)
      const sweptAt = clock
      advance(5 * SECOND)
      await post('heartbeat', { firmware_version: '1.0.0', rssi_dbm: -61 }, camera)

      const cameraId = (await component('esp32_cam')).id
      expect(await events()).toEqual([
        {
          componentId: cameraId,
          deviceEventId: null,
          code: 'device.offline',
          severity: 'warning',
          payload: null,
          occurredAt: new Date(lastSeen + 90 * SECOND),
          receivedAt: new Date(sweptAt),
        },
        {
          componentId: cameraId,
          deviceEventId: null,
          code: 'device.online',
          severity: 'warning',
          payload: null,
          occurredAt: new Date(clock),
          receivedAt: new Date(clock),
        },
      ])
      expect((await queued('device.connectivity')).map(({ detail }) => detail)).toEqual([
        'ESP32-CAM went offline (no heartbeat for 90 s).',
        'ESP32-CAM is back online.',
      ])
    })

    test('routing Off still writes the rows; a first heartbeat writes none', async () => {
      await route('device.connectivity', false)
      const monitor = new ConnectivityMonitor({ db, notifications, now: () => clock })
      advance(120 * SECOND)
      await post('heartbeat', { firmware_version: '1.0.0', rssi_dbm: -61 })
      expect(await eventCodes()).toEqual([])

      advance(91 * SECOND)
      await monitor.sweep()
      await post('heartbeat', { firmware_version: '1.0.0', rssi_dbm: -61 })

      expect(await eventCodes()).toEqual(['device.offline', 'device.online'])
      expect(await queued()).toEqual([])
    })
  })
})
