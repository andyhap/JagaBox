// No database: the routes run against a fake client, so these tests always run. The state
// changes and notifications are covered against PostgreSQL in services/device-telemetry.test.ts
// and services/device-events.test.ts.
import { describe, expect, test } from 'bun:test'
import { createApp } from '../app'
import type { PrismaClient } from '../generated/prisma/client'
import { generateDeviceToken, hashDeviceToken } from '../lib/device-token'
import type { ErrorBody } from '../lib/errors'
import type { NotificationService } from '../services/notifications'
import { deviceRoutes } from './device'

const controllerToken = generateDeviceToken()
const cameraToken = generateDeviceToken()
const boards = {
  [hashDeviceToken(controllerToken)]: { id: '00000000-0000-4000-8000-000000000001', kind: 'esp32' },
  [hashDeviceToken(cameraToken)]: { id: '00000000-0000-4000-8000-000000000002', kind: 'esp32_cam' },
}

const NOW = Date.parse('2026-11-30T10:00:00Z')

type EventRow = { componentId: string; deviceEventId: string; code: string; severity: string; payload?: unknown; occurredAt: Date | null; receivedAt: Date }

const setup = () => {
  const updates: unknown[] = []
  const readings: unknown[] = []
  const events: EventRow[] = []
  const queued: unknown[] = []
  const tx = {
    deviceComponent: {
      updateMany: async (args: unknown) => {
        updates.push(args)
        return { count: updates.length === 1 ? 0 : 1 }
      },
      findUniqueOrThrow: async () => ({ temperatureAlertedAt: null, humidityAlertedAt: null }),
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
    },
  }
  const db = {
    deviceKey: {
      findFirst: async ({ where }: { where: { tokenHash: string } }) => {
        const component = boards[where.tokenHash]
        return component ? { component: { ...component, smartSafe: { id: 'safe', number: 1 } } } : null
      },
    },
    $transaction: async (run: (client: typeof tx) => Promise<unknown>) => run(tx),
  } as unknown as PrismaClient
  const notifications = {
    enqueueEvent: async (message: unknown) => {
      queued.push(message)
      return null
    },
  } as unknown as NotificationService
  const app = createApp().use(deviceRoutes({ db, notifications, now: () => NOW }))

  const post = (path: string, body: unknown, { token = controllerToken, contentType = 'application/json' } = {}) =>
    app.handle(
      new Request(`http://localhost/api/v1/device/${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': contentType },
        body: typeof body === 'string' || body instanceof ReadableStream ? body : JSON.stringify(body),
      }),
    )
  return { post, updates, readings, events, queued }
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
    expect(updates.at(-1)).toMatchObject({
      data: { lastSeenAt: new Date(NOW), firmwareVersion: '1.0.0', rssiDbm: -61, connectivity: 'online' },
    })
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
