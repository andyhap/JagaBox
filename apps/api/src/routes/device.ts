import { Elysia, t } from 'elysia'
import { deviceGuard } from '../lib/device-guard'
import type { DeviceGuardOptions } from '../lib/device-guard'
import { validationError } from '../lib/errors'
import { DEVICE_EVENT_CODES, parseEventPayload } from '../lib/event-catalogue'
import { readJsonBody } from '../lib/request'
import { recordDeviceEvent } from '../services/device-events'
import { componentName, formatDeviceId } from '../services/device-registry'
import { recordHeartbeat, recordTelemetry } from '../services/device-telemetry'
import type { NotificationService } from '../services/notifications'

export type DeviceRoutesOptions = DeviceGuardOptions & { notifications: NotificationService }

// A heartbeat, telemetry, or event message is a few hundred bytes.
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

const eventBody = t.Object({
  // The board's idempotency key, for example a ULID or a boot counter with a sequence number.
  event_id: t.String({ minLength: 1, maxLength: 64, pattern: '^[0-9A-Za-z._:-]+$' }),
  code: t.Union(DEVICE_EVENT_CODES.map((code) => t.Literal(code))),
  occurred_at: t.Optional(t.String({ maxLength: 40, pattern: ISO_DATE_TIME })),
  // Checked after the key check (lib/event-catalogue.ts): t.Object and t.Record would turn a
  // string or an array into an object instead of refusing it.
  payload: t.Optional(t.Unknown()),
})

/** Undefined when the board sent no time, null when the time is not plausible. */
function parseDeviceTime(value: string | undefined, now: number): Date | null | undefined {
  if (value === undefined) return undefined
  const time = Date.parse(value)
  if (Number.isNaN(time)) throw validationError({ occurred_at: 'Send an ISO 8601 date and time.' })
  if (time < EARLIEST_DEVICE_TIME || time > now + MAX_CLOCK_AHEAD_MS) return null
  return new Date(time)
}

function deviceTime(value: string | undefined, now: number): Date | null {
  const time = parseDeviceTime(value, now)
  if (time === null) {
    throw validationError({ occurred_at: 'The device clock is not plausible. Leave occurred_at out until NTP syncs.' })
  }
  return time ?? null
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
          notifications,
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
    .post(
      '/events',
      async ({ device, body, set }) => {
        const at = now()
        const payload = parseEventPayload(body.code, body.payload)
        // Unlike telemetry, an event is never refused for its time: an implausible clock
        // stores no device time, and received_at stands in for it.
        await recordDeviceEvent(
          db,
          notifications,
          device.component.id,
          { eventId: body.event_id, code: body.code, occurredAt: parseDeviceTime(body.occurred_at, at) ?? null, payload },
          new Date(at),
        )
        // The same answer for a repeat, so a retry never looks like a failure.
        set.status = 204
      },
      { device: 'esp32', ...jsonBody, body: eventBody },
    )
}
