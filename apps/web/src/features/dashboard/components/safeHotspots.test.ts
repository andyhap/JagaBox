import { describe, expect, test } from 'bun:test'
import type { DeviceComponent, Overview, Telemetry } from '../../../lib/api/endpoints'
import { hotspotHealth } from './safeHotspots'

const board = (kind: DeviceComponent['kind'], status: DeviceComponent['status']): DeviceComponent => ({
  kind,
  status,
  last_seen_at: null,
  firmware_version: null,
  rssi_dbm: null,
})

const reading: Telemetry = {
  received_at: '2026-12-16T00:00:00Z',
  occurred_at: null,
  temperature_c: 27.4,
  humidity_pct: 58,
  door: 'closed',
  lock: 'locked',
  stale: false,
}

const overview = (components: DeviceComponent[], telemetry: Telemetry | null): Overview => ({
  smart_safe: null,
  components,
  telemetry,
  recent_events: [],
  last_24h: { events: { info: 0, warning: 0, critical: 0 }, photos: 0, upload_failures: 0 },
  latest_evidence: null,
})

describe('hotspotHealth', () => {
  test('is unknown everywhere before the overview loads', () => {
    expect(Object.values(hotspotHealth(null))).toEqual(Array(9).fill('unknown'))
  })

  test('marks boards and live sensors ok while reporting, and leaves the rest unknown', () => {
    const health = hotspotHealth(overview([board('esp32', 'online'), board('esp32_cam', 'online')], reading))
    expect(health).toMatchObject({ esp32: 'ok', cam: 'ok', reed: 'ok', sht: 'ok' })
    expect([health.rfid, health.mpu, health.display, health.buttons, health.leds]).toEqual(Array(5).fill('unknown'))
  })

  test('marks the controller sensors down when the controller is offline or telemetry is stale', () => {
    const offline = hotspotHealth(overview([board('esp32', 'offline'), board('esp32_cam', 'online')], reading))
    expect(offline).toMatchObject({ esp32: 'down', cam: 'ok', reed: 'down', sht: 'down' })

    const stale = hotspotHealth(overview([board('esp32', 'online')], { ...reading, stale: true }))
    expect(stale).toMatchObject({ esp32: 'ok', cam: 'down', reed: 'down', sht: 'down' })
  })

  test('marks the SHT31 down when its reading is invalid', () => {
    const health = hotspotHealth(overview([board('esp32', 'online')], { ...reading, humidity_pct: null }))
    expect(health).toMatchObject({ reed: 'ok', sht: 'down' })
  })
})
