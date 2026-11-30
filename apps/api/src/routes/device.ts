import { Elysia, t } from 'elysia'
import { deviceGuard } from '../lib/device-guard'
import type { DeviceGuardOptions } from '../lib/device-guard'
import { validationError } from '../lib/errors'
import { readJsonBody } from '../lib/request'
import { componentName, formatDeviceId } from '../services/device-registry'
import { recordHeartbeat, recordTelemetry } from '../services/device-telemetry'
import type { NotificationService } from '../services/notifications'

export type DeviceRoutesOptions = DeviceGuardOptions & { notifications: NotificationService }

// A heartbeat or telemetry message is a few hundred bytes.
const MAX_BODY_BYTES = 2 * 1024
// Device time is trusted only within these bounds; otherwise the clock is clearly wrong.
const MAX_CLOCK_AHEAD_MS = 5 * 60 * 1000
const EARLIEST_DEVICE_TIME = Date.parse('2026-01-01T00:00:00Z')
const ISO_DATE_TIME = '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(\\.\\d{1,9})?(Z|[+-]\\d{2}:\\d{2})$'

const jsonBody = { parse: ({ request }: { request: Request }) => readJsonBody(request, MAX_BODY_BYTES) }

// Elysia's t.Integer also takes numeric strings; a JSON number is required here.
const integer = (minimum: number, maximum: number) => t.Number({ minimum, maximum, multipleOf: 1 })

const heartbeatBody = t.Object({
  firmware_version: t.String({ minLength: 1, maxLength: 32, pattern: '^[0-9A-Za-z._+-]+$' }),
  rssi_dbm: integer(-127, 0),
  // Accepted for the firmware's sake, not stored.
  uptime_s: t.Optional(integer(0, 4_294_967)),
  // Stored by the Safe PIN sync (JB-006).
  applied_config_version: t.Optional(integer(0, 2_147_483_647)),
})

const telemetryBody = t.Object({
  occurred_at: t.Optional(t.String({ maxLength: 40, pattern: ISO_DATE_TIME })),
  temperature_c: t.Union([t.Number({ minimum: -40, maximum: 125 }), t.Null()]),
  humidity_pct: t.Union([t.Number({ minimum: 0, maximum: 100 }), t.Null()]),
  door: t.Union([t.Literal('open'), t.Literal('closed')]),
  lock: t.Union([t.Literal('locked'), t.Literal('unlocked')]),
})

function deviceTime(value: string | undefined, now: number): Date | null {
  if (value === undefined) return null
  const time = Date.parse(value)
  if (Number.isNaN(time)) throw validationError({ occurred_at: 'Send an ISO 8601 date and time.' })
  if (time < EARLIEST_DEVICE_TIME || time > now + MAX_CLOCK_AHEAD_MS) {
    throw validationError({ occurred_at: 'The device clock is not plausible. Leave occurred_at out until NTP syncs.' })
  }
  return new Date(time)
}

// Routes the boards call with their Device Key (docs/system-design/device-communication.md,
// sections 3 and 4). A user session is never accepted here.
export function deviceRoutes({ notifications, ...guardOptions }: DeviceRoutesOptions) {
  const { db, now = Date.now } = guardOptions

  return new Elysia({ prefix: '/api/v1/device' })
    .use(deviceGuard(guardOptions))
    .onAfterHandle(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .get(
      '/whoami',
      ({ device }) => ({
        id: device.component.id,
        kind: device.component.kind,
        name: componentName(device.component.kind),
        device_id: formatDeviceId(device.safe.number),
      }),
      { device: true },
    )
    .post(
      '/heartbeat',
      ({ device, body }) =>
        recordHeartbeat(
          db,
          notifications,
          device.component,
          { firmwareVersion: body.firmware_version, rssiDbm: body.rssi_dbm },
          new Date(now()),
        ),
      { device: true, ...jsonBody, body: heartbeatBody },
    )
    .post(
      '/telemetry',
      async ({ device, body, set }) => {
        const at = now()
        await recordTelemetry(
          db,
          device.component.id,
          {
            occurredAt: deviceTime(body.occurred_at, at),
            temperatureC: body.temperature_c,
            humidityPct: body.humidity_pct,
            door: body.door,
            lock: body.lock,
          },
          new Date(at),
        )
        set.status = 204
      },
      { device: 'esp32', ...jsonBody, body: telemetryBody },
    )
}
