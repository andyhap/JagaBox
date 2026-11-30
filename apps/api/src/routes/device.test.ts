// No database: the routes run against a fake client, so these tests always run. The state
// changes and notifications are covered against PostgreSQL in services/device-telemetry.test.ts.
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

const setup = () => {
  const updates: unknown[] = []
  const readings: unknown[] = []
  const tx = {
    deviceComponent: {
      updateMany: async (args: unknown) => {
        updates.push(args)
        return { count: updates.length === 1 ? 0 : 1 }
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
    telemetryReading: {
      create: async ({ data }: { data: unknown }) => {
        readings.push(data)
        return data
      },
    },
    $transaction: async (run: (client: typeof tx) => Promise<unknown>) => run(tx),
  } as unknown as PrismaClient
  const notifications = { enqueueEvent: async () => null } as unknown as NotificationService
  const app = createApp().use(deviceRoutes({ db, notifications, now: () => NOW }))

  const post = (path: string, body: unknown, { token = controllerToken, contentType = 'application/json' } = {}) =>
    app.handle(
      new Request(`http://localhost/api/v1/device/${path}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': contentType },
        body: typeof body === 'string' || body instanceof ReadableStream ? body : JSON.stringify(body),
      }),
    )
  return { post, updates, readings }
}

const errorOf = async (response: Response) => ((await response.json()) as ErrorBody).error

const heartbeat = { firmware_version: '1.0.0', rssi_dbm: -61 }
const telemetry = { temperature_c: 27.4, humidity_pct: 58, door: 'closed', lock: 'locked' }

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

describe('device request bodies', () => {
  test.each(['heartbeat', 'telemetry'])('%s refuses anything but JSON', async (path) => {
    const { post } = setup()
    const response = await post(path, 'firmware_version=1.0.0', { contentType: 'application/x-www-form-urlencoded' })
    expect(response.status).toBe(415)
    expect((await errorOf(response)).code).toBe('unsupported_media_type')
  })

  test.each(['heartbeat', 'telemetry'])('%s refuses a body over 2 KB', async (path) => {
    const { post } = setup()
    const response = await post(path, { ...heartbeat, ...telemetry, padding: 'x'.repeat(2048) })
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

  test.each(['heartbeat', 'telemetry'])('%s refuses broken JSON', async (path) => {
    const { post } = setup()
    const response = await post(path, '{"firmware_version":')
    expect(response.status).toBe(400)
    expect((await errorOf(response)).code).toBe('invalid_body')
  })

  test.each(['heartbeat', 'telemetry'])('%s refuses a missing or unknown token with 401', async (path) => {
    const { post } = setup()
    const body = path === 'heartbeat' ? heartbeat : telemetry
    for (const token of ['nope', generateDeviceToken()]) {
      const response = await post(path, body, { token })
      expect(response.status).toBe(401)
      expect((await errorOf(response)).code).toBe('unauthenticated')
    }
  })
})
