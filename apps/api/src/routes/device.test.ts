// No database: the routes run against a fake client, so these tests always run. The state
// changes and notifications are covered against PostgreSQL in services/device-telemetry.test.ts
// and services/device-events.test.ts.
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../app'
import type { PrismaClient } from '../generated/prisma/client'
import { generateDeviceToken, hashDeviceToken } from '../lib/device-token'
import type { ErrorBody } from '../lib/errors'
import { EvidenceStore } from '../lib/evidence-store'
import { createPinVerifier, SAFE_PIN_PURPOSE, sealPinVerifier } from '../lib/safe-pin'
import { createSecretBox } from '../lib/secret-box'
import { makeJpeg } from '../lib/test-jpeg'
import type { NotificationService } from '../services/notifications'
import { deviceRoutes } from './device'

const controllerToken = generateDeviceToken()
const cameraToken = generateDeviceToken()
const boards = {
  [hashDeviceToken(controllerToken)]: { id: '00000000-0000-4000-8000-000000000001', kind: 'esp32' },
  [hashDeviceToken(cameraToken)]: { id: '00000000-0000-4000-8000-000000000002', kind: 'esp32_cam' },
}

const NOW = Date.parse('2026-11-30T10:00:00Z')

type EventRow = {
  componentId: string
  deviceEventId: string
  code: string
  severity: string
  payload?: unknown
  occurredAt: Date | null
  receivedAt: Date
  evidenceDueAt: Date | null
}
type PhotoRow = { id: string; componentId: string; captureId: string; sequence: number; storageKey: string; [field: string]: unknown }

// Each setup gets its own photo directory, removed after the file.
const photoDirs: string[] = []
afterAll(() => {
  for (const dir of photoDirs) rmSync(dir, { recursive: true, force: true })
})
const photoFiles = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())

const pinSecrets = createSecretBox(new Uint8Array(32).fill(3), SAFE_PIN_PURPOSE)
type StoredPin = { configVersion: number; algorithm: 'sha256'; mode: 'custom'; verifierCiphertext: string; verifierKeyId: string }
const storedPin = (configVersion: number, box = pinSecrets): StoredPin => ({
  configVersion,
  algorithm: 'sha256',
  mode: 'custom',
  verifierCiphertext: sealPinVerifier(box, createPinVerifier('123412', Buffer.alloc(16, 1))),
  verifierKeyId: box.keyId,
})

const setup = ({ minFreeBytes = 1, pin = null }: { minFreeBytes?: number; pin?: StoredPin | null } = {}) => {
  const updates: unknown[] = []
  const readings: unknown[] = []
  const events: EventRow[] = []
  const photos: PhotoRow[] = []
  const queued: unknown[] = []
  const photoDir = mkdtempSync(join(tmpdir(), 'jagabox-device-test-'))
  photoDirs.push(photoDir)
  const evidence = new EvidenceStore(photoDir, { minFreeBytes })
  const tx = {
    deviceComponent: {
      updateMany: async (args: unknown) => {
        updates.push(args)
        return { count: updates.length === 1 ? 0 : 1 }
      },
      findUniqueOrThrow: async () => ({ temperatureAlertedAt: null, humidityAlertedAt: null, smartSafeId: 'safe' }),
    },
    telemetryReading: {
      create: async ({ data }: { data: unknown }) => {
        readings.push(data)
        return data
      },
      findMany: async () => [],
    },
    deviceEvent: {
      create: async ({ data }: { data: unknown }) => data,
      // Like ON CONFLICT DO NOTHING on (component_id, device_event_id).
      createMany: async ({ data }: { data: EventRow[] }) => {
        let count = 0
        for (const row of data) {
          if (events.some((event) => event.componentId === row.componentId && event.deviceEventId === row.deviceEventId)) continue
          events.push(row)
          count += 1
        }
        return { count }
      },
      findUniqueOrThrow: async () => ({ id: 'event' }),
      update: async () => ({}),
    },
    // Like ON CONFLICT DO NOTHING on (component_id, capture_id, sequence).
    evidencePhoto: {
      createMany: async ({ data }: { data: PhotoRow[] }) => {
        let count = 0
        for (const row of data) {
          const repeat = photos.some(
            (photo) => photo.componentId === row.componentId && photo.captureId === row.captureId && photo.sequence === row.sequence,
          )
          if (repeat) continue
          photos.push(row)
          count += 1
        }
        return { count }
      },
      count: async () => 0,
      findMany: async () => [],
    },
    // No alarm to link a photo to.
    $queryRaw: async () => [],
    safePin: { findUnique: async () => (pin ? { configVersion: pin.configVersion } : null) },
  }
  const db = {
    deviceKey: {
      findFirst: async ({ where }: { where: { tokenHash: string } }) => {
        const component = boards[where.tokenHash]
        return component ? { component: { ...component, smartSafe: { id: 'safe', number: 1 } } } : null
      },
    },
    $transaction: async (run: (client: typeof tx) => Promise<unknown>) => run(tx),
    safePin: { findUnique: async () => pin },
  } as unknown as PrismaClient
  const notifications = {
    enqueueEvent: async (message: unknown) => {
      queued.push(message)
      return null
    },
  } as unknown as NotificationService
  const app = createApp().use(deviceRoutes({ db, notifications, evidence, pinSecrets, now: () => NOW }))

  const post = (path: string, body: unknown, { token = controllerToken, contentType = 'application/json' } = {}) =>
    app.handle(
      new Request(`http://localhost/api/v1/device/${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': contentType },
        body: typeof body === 'string' || body instanceof ReadableStream ? body : JSON.stringify(body),
      }),
    )
  const upload = (
    body: RequestInit['body'],
    {
      token = cameraToken,
      contentType = 'image/jpeg',
      headers = {},
    }: { token?: string; contentType?: string | null; headers?: Record<string, string | undefined> } = {},
  ) => {
    const all: Record<string, string | undefined> = {
      authorization: `Bearer ${token}`,
      'content-type': contentType ?? undefined,
      'x-alarm-reason': 'PINTU',
      'x-capture-id': 'boot3:17',
      'x-photo-sequence': '1',
      ...headers,
    }
    return app.handle(
      new Request('http://localhost/api/v1/device/evidence', {
        method: 'POST',
        headers: Object.fromEntries(Object.entries(all).filter((entry): entry is [string, string] => entry[1] !== undefined)),
        body,
      }),
    )
  }
  const get = (path: string, token?: string) =>
    app.handle(
      new Request(`http://localhost/api/v1/device/${path}`, {
        headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
      }),
    )
  return { post, get, upload, updates, readings, events, photos, queued, photoDir }
}

const errorOf = async (response: Response) => ((await response.json()) as ErrorBody).error

const heartbeat = { firmware_version: '1.0.0', rssi_dbm: -61 }
const telemetry = { temperature_c: 27.4, humidity_pct: 58, door: 'closed', lock: 'locked' }
const event = { event_id: '01JDX3Z7K8Q2M5N4P6R8S0T2V4', code: 'alarm.door_forced' }
const bodyFor = (path: string) => (path === 'heartbeat' ? heartbeat : path === 'telemetry' ? telemetry : event)

describe('heartbeat route', () => {
  test('answers with the config version and stores the heartbeat', async () => {
    const { post, updates } = setup()
    const response = await post('heartbeat', { ...heartbeat, uptime_s: 3600, applied_config_version: 0, extra: 'x' })

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ config_version: 0 })
    expect(updates[1]).toMatchObject({
      data: { lastSeenAt: new Date(NOW), firmwareVersion: '1.0.0', rssiDbm: -61, connectivity: 'online' },
    })
    // The ESP32 Controller's applied version, with its time only when the value changes.
    expect(updates[2]).toMatchObject({
      where: { OR: [{ appliedConfigVersion: null }, { appliedConfigVersion: { not: 0 } }] },
      data: { appliedConfigVersion: 0, configAppliedAt: new Date(NOW) },
    })
  })

  test('answers the Safe PIN version to the ESP32 Controller only', async () => {
    const controller = setup({ pin: storedPin(3) })
    expect(await (await controller.post('heartbeat', heartbeat)).json()).toEqual({ config_version: 3 })
    // Without applied_config_version nothing about it is stored.
    expect(controller.updates).toHaveLength(2)

    const camera = setup({ pin: storedPin(3) })
    const response = await camera.post('heartbeat', { ...heartbeat, applied_config_version: 3 }, { token: cameraToken })
    expect(await response.json()).toEqual({ config_version: 0 })
    // The camera's report is ignored.
    expect(camera.updates).toHaveLength(2)
  })

  test('both boards may send it', async () => {
    const { post } = setup()
    expect((await post('heartbeat', heartbeat, { token: cameraToken })).status).toBe(200)
  })

  test.each([
    ['firmware_version', { firmware_version: '' }],
    ['firmware_version', { firmware_version: 'x'.repeat(33) }],
    ['firmware_version', { firmware_version: '1.0 beta' }],
    ['firmware_version', { firmware_version: undefined }],
    ['rssi_dbm', { rssi_dbm: -128 }],
    ['rssi_dbm', { rssi_dbm: 1 }],
    ['rssi_dbm', { rssi_dbm: -60.5 }],
    ['rssi_dbm', { rssi_dbm: '-60' }],
    ['rssi_dbm', { rssi_dbm: undefined }],
    ['uptime_s', { uptime_s: -1 }],
    ['uptime_s', { uptime_s: 4_294_968 }],
    ['applied_config_version', { applied_config_version: -1 }],
    ['applied_config_version', { applied_config_version: 1.5 }],
  ])('refuses a bad %s', async (field, change) => {
    const { post, updates } = setup()
    const response = await post('heartbeat', { ...heartbeat, ...change })

    expect(response.status).toBe(422)
    const error = await errorOf(response)
    expect(error.code).toBe('validation_failed')
    expect(Object.keys(error.fields ?? {})).toEqual([field])
    expect(updates).toHaveLength(0)
  })

  test('accepts the edges of each range', async () => {
    const { post } = setup()
    for (const change of [
      { firmware_version: 'v'.repeat(32), rssi_dbm: -127, uptime_s: 0 },
      { firmware_version: '1.2.3-rc.1+build_7', rssi_dbm: 0, uptime_s: 4_294_967 },
    ]) {
      expect((await post('heartbeat', { ...heartbeat, ...change })).status).toBe(200)
    }
  })
})

describe('config route', () => {
  test('gives the ESP32 Controller version 0 and no PIN before one is saved', async () => {
    const { get } = setup()
    const response = await get('config', controllerToken)

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ config_version: 0, pin_mode: 'firmware_default', safe_pin: null })
  })

  test('gives the ESP32 Controller the opened verifier', async () => {
    const { get } = setup({ pin: storedPin(2) })
    const response = await get('config', controllerToken)
    const text = await response.text()

    expect(response.status).toBe(200)
    expect(JSON.parse(text)).toEqual({
      config_version: 2,
      pin_mode: 'custom',
      safe_pin: { algorithm: 'sha256', ...createPinVerifier('123412', Buffer.alloc(16, 1)) },
    })
    expect(text).not.toContain('123412')
  })

  test('the camera cannot read it, and a missing token gets 401', async () => {
    const { get } = setup({ pin: storedPin(1) })
    const camera = await get('config', cameraToken)
    expect(camera.status).toBe(403)
    expect((await errorOf(camera)).code).toBe('forbidden')
    expect((await get('config')).status).toBe(401)
  })

  test('a verifier sealed with another key answers 503 without detail', async () => {
    const other = createSecretBox(new Uint8Array(32).fill(4), SAFE_PIN_PURPOSE)
    const { get } = setup({ pin: storedPin(1, other) })
    const response = await get('config', controllerToken)

    expect(response.status).toBe(503)
    expect(await errorOf(response)).toEqual({ code: 'config_unavailable', message: 'The configuration is not available.' })
  })
})

describe('telemetry route', () => {
  test('stores the reading with the server time and no device time', async () => {
    const { post, readings } = setup()
    const response = await post('telemetry', telemetry)

    expect(response.status).toBe(204)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(readings).toEqual([
      {
        componentId: boards[hashDeviceToken(controllerToken)]?.id,
        occurredAt: null,
        receivedAt: new Date(NOW),
        temperatureC: 27.4,
        humidityPct: 58,
        doorState: 'closed',
        lockState: 'locked',
      },
    ])
  })

  test('keeps the device time and a missing SHT31 reading', async () => {
    const { post, readings } = setup()
    const occurredAt = '2026-11-30T09:59:58Z'
    const response = await post('telemetry', { ...telemetry, occurred_at: occurredAt, temperature_c: null, humidity_pct: null })

    expect(response.status).toBe(204)
    expect(readings[0]).toMatchObject({ occurredAt: new Date(occurredAt), temperatureC: null, humidityPct: null })
  })

  test('the camera cannot send telemetry', async () => {
    const { post, readings } = setup()
    const response = await post('telemetry', telemetry, { token: cameraToken })

    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('forbidden')
    expect(readings).toHaveLength(0)
  })

  test.each([
    ['temperature_c', { temperature_c: -40.1 }],
    ['temperature_c', { temperature_c: 125.1 }],
    ['temperature_c', { temperature_c: '27' }],
    ['temperature_c', { temperature_c: undefined }],
    ['humidity_pct', { humidity_pct: -0.1 }],
    ['humidity_pct', { humidity_pct: 100.1 }],
    ['door', { door: 'ajar' }],
    ['door', { door: undefined }],
    ['lock', { lock: 'open' }],
    ['occurred_at', { occurred_at: 'yesterday' }],
    ['occurred_at', { occurred_at: '2026-11-30T10:00:00' }],
    ['occurred_at', { occurred_at: '2026-13-30T10:00:00Z' }],
    ['occurred_at', { occurred_at: '2026-11-30T10:05:01Z' }],
    ['occurred_at', { occurred_at: '2025-12-31T23:59:59Z' }],
    ['occurred_at', { occurred_at: null }],
  ])('refuses a bad %s', async (field, change) => {
    const { post, readings } = setup()
    const response = await post('telemetry', { ...telemetry, ...change })

    expect(response.status).toBe(422)
    const error = await errorOf(response)
    expect(error.code).toBe('validation_failed')
    expect(Object.keys(error.fields ?? {})).toEqual([field])
    expect(readings).toHaveLength(0)
  })

  test('accepts the edges of each range', async () => {
    const { post } = setup()
    for (const change of [
      { temperature_c: -40, humidity_pct: 0, occurred_at: '2026-01-01T00:00:00Z' },
      { temperature_c: 125, humidity_pct: 100, occurred_at: '2026-11-30T17:05:00.000+07:00' },
    ]) {
      expect((await post('telemetry', { ...telemetry, ...change })).status).toBe(204)
    }
  })
})

describe('events route', () => {
  const controllerId = boards[hashDeviceToken(controllerToken)]?.id

  test.each([
    ['access.granted', 'info', {}, null, null],
    ['access.denied', 'warning', { method: 'pin' }, { method: 'pin' }, null],
    ['alarm.access_failed', 'critical', { method: 'rfid' }, { method: 'rfid' }, { category: 'access.denied', detail: 'Alarm after 3 failed attempts. Last attempt: wrong card.' }],
    ['alarm.door_forced', 'critical', {}, null, { category: 'alarm.door_forced', detail: 'Door opened while the safe was locked.' }],
    ['alarm.shock', 'critical', { peak_g: 2.5 }, { peak_g: 2.5 }, { category: 'motion.unexpected', detail: 'Shock detected while the safe was locked.' }],
    ['alarm.cleared', 'info', { method: 'pin' }, { method: 'pin' }, null],
    ['door.opened', 'info', {}, null, { category: 'door.state_changed', detail: 'Door opened.' }],
    ['door.closed', 'info', {}, null, { category: 'door.state_changed', detail: 'Door closed.' }],
  ])('stores %s as %s and queues only a mapped category', async (code, severity, payload, stored, message) => {
    const { post, events, queued } = setup()
    const response = await post('events', { event_id: 'boot7:42', code, payload })

    expect(response.status).toBe(204)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(events).toEqual([
      {
        componentId: controllerId ?? '',
        deviceEventId: 'boot7:42',
        code,
        severity,
        payload: stored ?? undefined,
        occurredAt: null,
        receivedAt: new Date(NOW),
        // The alarms that take photos wait 60 s for one (JB-005).
        evidenceDueAt: code.startsWith('alarm.') && code !== 'alarm.cleared' ? new Date(NOW + 60_000) : null,
      },
    ])
    expect(queued).toEqual(message ? [{ ...message, occurredAt: new Date(NOW) }] : [])
  })

  test('a repeated event_id answers 204 and stores and queues once', async () => {
    const { post, events, queued } = setup()
    expect((await post('events', event)).status).toBe(204)
    expect((await post('events', { ...event, code: 'door.opened' })).status).toBe(204)
    expect(events).toHaveLength(1)
    expect(queued).toHaveLength(1)
  })

  test('keeps a plausible device time and uses it for the message', async () => {
    const { post, events, queued } = setup()
    const occurredAt = '2026-11-30T09:59:00Z'
    await post('events', { ...event, occurred_at: occurredAt })

    expect(events[0]?.occurredAt).toEqual(new Date(occurredAt))
    expect(queued).toEqual([expect.objectContaining({ occurredAt: new Date(occurredAt) })])
  })

  test.each(['2026-11-30T10:05:01Z', '2025-12-31T23:59:59Z'])(
    'stores an implausible device time %s as null instead of refusing it',
    async (occurredAt) => {
      const { post, events, queued } = setup()
      expect((await post('events', { ...event, occurred_at: occurredAt })).status).toBe(204)
      expect(events[0]?.occurredAt).toBeNull()
      expect(queued).toEqual([expect.objectContaining({ occurredAt: new Date(NOW) })])
    },
  )

  test('accepts the edges of the device time', async () => {
    const { post, events } = setup()
    await post('events', { ...event, event_id: 'a', occurred_at: '2026-01-01T00:00:00Z' })
    await post('events', { ...event, event_id: 'b', occurred_at: '2026-11-30T17:05:00.000+07:00' })
    expect(events.map(({ occurredAt }) => occurredAt)).toEqual([
      new Date('2026-01-01T00:00:00Z'),
      new Date('2026-11-30T10:05:00Z'),
    ])
  })

  test('drops payload fields the code does not allow', async () => {
    const { post, events } = setup()
    await post('events', { ...event, event_id: 'a', code: 'access.denied', payload: { method: 'rfid', uid: '04A1B2C3', pin: '1234' } })
    await post('events', { ...event, event_id: 'b', code: 'alarm.door_forced', payload: { method: 'pin', peak_g: 3 } })
    await post('events', { ...event, event_id: 'c', code: 'alarm.shock', payload: { method: 'pin' } })
    await post('events', { ...event, event_id: 'd', code: 'alarm.cleared' })

    expect(events.map(({ payload }) => payload)).toEqual([{ method: 'rfid' }, undefined, undefined, undefined])
  })

  test('the access_failed detail line names no method when none was sent', async () => {
    const { post, queued } = setup()
    await post('events', { ...event, code: 'alarm.access_failed' })
    expect(queued).toEqual([expect.objectContaining({ detail: 'Alarm after 3 failed attempts.' })])
  })

  test('access.denied never queues a message', async () => {
    const { post, events, queued } = setup()
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await post('events', { event_id: `deny-${attempt}`, code: 'access.denied', payload: { method: 'rfid' } })
    }
    expect(events).toHaveLength(3)
    expect(queued).toEqual([])
  })

  test('the camera cannot send events', async () => {
    const { post, events } = setup()
    const response = await post('events', event, { token: cameraToken })

    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('forbidden')
    expect(events).toHaveLength(0)
  })

  test.each([
    ['event_id', { event_id: '' }],
    ['event_id', { event_id: 'x'.repeat(65) }],
    ['event_id', { event_id: 'boot 7' }],
    ['event_id', { event_id: 'boot/7' }],
    ['event_id', { event_id: 42 }],
    ['event_id', { event_id: undefined }],
    ['code', { code: 'alarm.fire' }],
    ['code', { code: 'device.offline' }],
    ['code', { code: 'environment.temperature_high' }],
    ['code', { code: undefined }],
    ['occurred_at', { occurred_at: 'yesterday' }],
    ['occurred_at', { occurred_at: '2026-11-30T10:00:00' }],
    ['occurred_at', { occurred_at: '2026-13-30T10:00:00Z' }],
    ['occurred_at', { occurred_at: null }],
    ['payload', { payload: 'pin' }],
    ['payload', { payload: ['pin'] }],
    ['payload', { payload: null }],
    ['payload/method', { code: 'access.denied' }],
    ['payload/method', { code: 'access.denied', payload: {} }],
    ['payload/method', { code: 'access.denied', payload: { method: 'face' } }],
    ['payload/method', { code: 'alarm.access_failed', payload: { method: 'PIN' } }],
    ['payload/method', { code: 'alarm.cleared', payload: { method: 1 } }],
    ['payload/peak_g', { code: 'alarm.shock', payload: { peak_g: '3' } }],
    ['payload/peak_g', { code: 'alarm.shock', payload: { peak_g: -0.1 } }],
    ['payload/peak_g', { code: 'alarm.shock', payload: { peak_g: 16.1 } }],
  ])('refuses a bad %s', async (field, change) => {
    const { post, events, queued } = setup()
    const response = await post('events', { ...event, ...change })

    expect(response.status).toBe(422)
    const error = await errorOf(response)
    expect(error.code).toBe('validation_failed')
    expect(Object.keys(error.fields ?? {})).toEqual([field])
    expect(events).toHaveLength(0)
    expect(queued).toHaveLength(0)
  })

  test('accepts the edges of each range', async () => {
    const { post, events } = setup()
    for (const change of [
      { event_id: 'x', code: 'alarm.shock', payload: { peak_g: 0 } },
      { event_id: `${'A'.repeat(60)}._:-`, code: 'alarm.shock', payload: { peak_g: 16 } },
    ]) {
      expect((await post('events', { ...event, ...change })).status).toBe(204)
    }
    expect(events.map(({ payload }) => payload)).toEqual([{ peak_g: 0 }, { peak_g: 16 }])
  })
})

describe('device request bodies', () => {
  test.each(['heartbeat', 'telemetry', 'events'])('%s refuses anything but JSON', async (path) => {
    const { post } = setup()
    const response = await post(path, 'firmware_version=1.0.0', { contentType: 'application/x-www-form-urlencoded' })
    expect(response.status).toBe(415)
    expect((await errorOf(response)).code).toBe('unsupported_media_type')
  })

  test.each(['heartbeat', 'telemetry', 'events'])('%s refuses a body over 2 KB', async (path) => {
    const { post } = setup()
    const response = await post(path, { ...bodyFor(path), padding: 'x'.repeat(2048) })
    expect(response.status).toBe(413)
    expect((await errorOf(response)).code).toBe('payload_too_large')
  })

  test('a chunked body over 2 KB is refused too', async () => {
    const { post } = setup()
    const chunk = new TextEncoder().encode(`{"padding":"${'x'.repeat(3000)}"}`)
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunk)
        controller.close()
      },
    })
    const response = await post('heartbeat', stream)
    expect(response.status).toBe(413)
  })

  test.each(['heartbeat', 'telemetry', 'events'])('%s refuses broken JSON', async (path) => {
    const { post } = setup()
    const response = await post(path, '{"firmware_version":')
    expect(response.status).toBe(400)
    expect((await errorOf(response)).code).toBe('invalid_body')
  })

  test.each(['heartbeat', 'telemetry', 'events'])('%s refuses a missing or unknown token with 401', async (path) => {
    const { post } = setup()
    for (const token of ['nope', generateDeviceToken()]) {
      const response = await post(path, bodyFor(path), { token })
      expect(response.status).toBe(401)
      expect((await errorOf(response)).code).toBe('unauthenticated')
    }
  })
})

describe('evidence route', () => {
  const cameraId = boards[hashDeviceToken(cameraToken)]?.id
  const photo = makeJpeg({ width: 800, height: 600, byteLength: 20_000 })

  test('stores a photo with server-made metadata and queues it', async () => {
    const { upload, photos, queued, photoDir } = setup()
    const response = await upload(photo, { headers: { 'x-alarm-reason': 'GUNCANG', 'x-captured-at': '2026-11-30T09:59:58Z' } })

    expect(response.status).toBe(204)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(photos).toHaveLength(1)
    const [row] = photos
    expect(row).toMatchObject({
      componentId: cameraId,
      reason: 'shock',
      captureId: 'boot3:17',
      sequence: 1,
      byteSize: photo.byteLength,
      sha256: new Bun.CryptoHasher('sha256').update(photo).digest('hex'),
      width: 800,
      height: 600,
      capturedAt: new Date('2026-11-30T09:59:58Z'),
      receivedAt: new Date(NOW),
    })
    expect(row?.storageKey).toBe(`2026/11/${row?.id}.jpg`)
    expect(photoFiles(photoDir).map(({ name }) => name)).toEqual([`${row?.id}.jpg`])
    expect(queued).toEqual([{ category: 'motion.unexpected', occurredAt: new Date('2026-11-30T09:59:58Z'), evidenceId: row?.id }])
  })

  test.each([
    ['PINTU', 'door_forced', 'alarm.door_forced'],
    ['AKSES', 'access_failed', 'access.denied'],
  ])('maps %s to %s under %s', async (header, reason, category) => {
    const { upload, photos, queued } = setup()
    expect((await upload(photo, { headers: { 'x-alarm-reason': header } })).status).toBe(204)
    expect(photos[0]?.reason).toBe(reason)
    expect(queued).toEqual([expect.objectContaining({ category })])
  })

  test.each(['2026-11-30T10:05:01Z', '2025-12-31T23:59:59Z'])('stores an implausible capture time %s as null', async (capturedAt) => {
    const { upload, photos, queued } = setup()
    expect((await upload(photo, { headers: { 'x-captured-at': capturedAt } })).status).toBe(204)
    expect(photos[0]?.capturedAt).toBeNull()
    expect(queued).toEqual([expect.objectContaining({ occurredAt: new Date(NOW) })])
  })

  test('a repeat answers 204 and keeps one row and one file', async () => {
    const { upload, photos, queued, photoDir } = setup()
    expect((await upload(photo)).status).toBe(204)
    expect((await upload(photo)).status).toBe(204)
    expect(photos).toHaveLength(1)
    expect(queued).toHaveLength(1)
    expect(photoFiles(photoDir)).toHaveLength(1)

    expect((await upload(photo, { headers: { 'x-photo-sequence': '2' } })).status).toBe(204)
    expect(photos).toHaveLength(2)
  })

  test('an ESP32 key gets 403 and nothing is stored', async () => {
    const { upload, photos, photoDir } = setup()
    const response = await upload(photo, { token: controllerToken })
    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('forbidden')
    expect(photos).toHaveLength(0)
    expect(photoFiles(photoDir)).toHaveLength(0)
  })

  test('a missing or unknown key gets 401', async () => {
    const { upload } = setup()
    for (const token of ['nope', generateDeviceToken()]) {
      const response = await upload(photo, { token })
      expect(response.status).toBe(401)
      expect((await errorOf(response)).code).toBe('unauthenticated')
    }
  })

  test.each([
    ['text/plain', 'not a photo'],
    ['image/png', photo],
    ['application/json', '{}'],
    [null, photo],
  ])('refuses the content type %s with 415', async (contentType, body) => {
    const { upload, photos } = setup()
    const response = await upload(body, { contentType })
    expect(response.status).toBe(415)
    expect((await errorOf(response)).code).toBe('unsupported_media_type')
    expect(photos).toHaveLength(0)
  })

  test('accepts a content type with parameters', async () => {
    const { upload } = setup()
    expect((await upload(photo, { contentType: 'Image/JPEG; charset=binary' })).status).toBe(204)
  })

  test('refuses a photo over 300 KB by Content-Length', async () => {
    const { upload, photos } = setup()
    const response = await upload(makeJpeg({ byteLength: 300 * 1024 + 1 }))
    expect(response.status).toBe(413)
    expect((await errorOf(response)).code).toBe('payload_too_large')
    expect(photos).toHaveLength(0)
  })

  test('refuses a chunked photo over 300 KB while reading it', async () => {
    const { upload, photos, photoDir } = setup()
    const big = makeJpeg({ byteLength: 400 * 1024 })
    let pulled = 0
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (pulled >= big.byteLength) return controller.close()
        controller.enqueue(big.slice(pulled, pulled + 64 * 1024))
        pulled += 64 * 1024
      },
    })
    const response = await upload(stream)
    expect(response.status).toBe(413)
    expect(pulled).toBeLessThan(big.byteLength)
    expect(photos).toHaveLength(0)
    expect(photoFiles(photoDir)).toHaveLength(0)
  })

  test('accepts exactly 300 KB', async () => {
    const { upload } = setup()
    expect((await upload(makeJpeg({ byteLength: 300 * 1024 }))).status).toBe(204)
  })

  test('refuses an empty body with 400', async () => {
    const { upload } = setup()
    for (const body of [null, new Uint8Array(0)]) {
      const response = await upload(body)
      expect(response.status).toBe(400)
      expect((await errorOf(response)).code).toBe('invalid_body')
    }
  })

  test.each([
    ['a PNG', Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])],
    ['a cut-off JPEG', photo.slice(0, 1000)],
    ['text', new TextEncoder().encode('hello')],
    ['a frame over 4096 px', makeJpeg({ width: 5000, height: 600 })],
  ])('refuses %s as photo with 422', async (_name, body) => {
    const { upload, photos, photoDir } = setup()
    const response = await upload(body)
    expect(response.status).toBe(422)
    const error = await errorOf(response)
    expect(error.code).toBe('validation_failed')
    expect(Object.keys(error.fields ?? {})).toEqual(['photo'])
    expect(photos).toHaveLength(0)
    expect(photoFiles(photoDir)).toHaveLength(0)
  })

  test.each([
    ['x-alarm-reason', { 'x-alarm-reason': undefined }],
    ['x-alarm-reason', { 'x-alarm-reason': 'pintu' }],
    ['x-alarm-reason', { 'x-alarm-reason': 'FIRE' }],
    ['x-capture-id', { 'x-capture-id': undefined }],
    ['x-capture-id', { 'x-capture-id': 'x'.repeat(65) }],
    ['x-capture-id', { 'x-capture-id': '../boot3' }],
    ['x-capture-id', { 'x-capture-id': 'boot 3' }],
    ['x-photo-sequence', { 'x-photo-sequence': undefined }],
    ['x-photo-sequence', { 'x-photo-sequence': '0' }],
    ['x-photo-sequence', { 'x-photo-sequence': '4' }],
    ['x-photo-sequence', { 'x-photo-sequence': '01' }],
    ['x-captured-at', { 'x-captured-at': 'yesterday' }],
    ['x-captured-at', { 'x-captured-at': '2026-11-30T10:00:00' }],
  ])('refuses a bad %s header with 422', async (field, headers) => {
    const { upload, photos } = setup()
    const response = await upload(photo, { headers })
    expect(response.status).toBe(422)
    const error = await errorOf(response)
    expect(error.code).toBe('validation_failed')
    expect(Object.keys(error.fields ?? {})).toEqual([field])
    expect(photos).toHaveLength(0)
  })

  test('accepts the edges of each header', async () => {
    const { upload, photos } = setup()
    for (const headers of [
      { 'x-capture-id': 'x', 'x-photo-sequence': '1' },
      { 'x-capture-id': `${'A'.repeat(60)}._:-`, 'x-photo-sequence': '3', 'x-captured-at': '2026-11-30T17:05:00.000+07:00' },
    ]) {
      expect((await upload(photo, { headers })).status).toBe(204)
    }
    expect(photos.map(({ sequence }) => sequence)).toEqual([1, 3])
  })

  test('checks the headers before the key', async () => {
    const { upload } = setup()
    const response = await upload(photo, { token: 'nope', headers: { 'x-photo-sequence': '9' } })
    expect(response.status).toBe(422)
  })

  test('allows 60 photos an hour per camera', async () => {
    const { upload, photos } = setup()
    for (let index = 1; index <= 60; index += 1) {
      expect((await upload(photo, { headers: { 'x-capture-id': `c${index}` } })).status).toBe(204)
    }
    const response = await upload(photo, { headers: { 'x-capture-id': 'c61' } })
    expect(response.status).toBe(429)
    expect((await errorOf(response)).code).toBe('rate_limited')
    expect(Number(response.headers.get('retry-after'))).toBeGreaterThan(0)
    expect(photos).toHaveLength(60)
  })

  test('answers 503 when the disk is nearly full', async () => {
    const { upload, photos, photoDir } = setup({ minFreeBytes: Number.MAX_SAFE_INTEGER })
    const response = await upload(photo)
    expect(response.status).toBe(503)
    const error = await errorOf(response)
    expect(error.code).toBe('storage_unavailable')
    expect(error.message).not.toContain(photoDir)
    expect(photos).toHaveLength(0)
    expect(photoFiles(photoDir)).toHaveLength(0)
  })
})
