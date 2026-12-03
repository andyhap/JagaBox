import { describe, expect, test } from 'bun:test'
import type { DeviceEventItem, Overview } from './api/endpoints'
import { eventDetail, eventTitle, liveState, parseRef, rangeOptions } from './deviceData'
import { formatNumber } from './formatNumber'
import { formatWibDateTime, formatWibShortDateTime } from './formatTime'
import { translators } from './i18n/translate'

describe('formatWibDateTime', () => {
  test('formats in WIB regardless of the input offset', () => {
    expect(formatWibDateTime('2026-10-14T21:14:09+07:00')).toBe('14 Oct 2026 · 21:14:09 WIB')
    expect(formatWibDateTime('2026-10-15T01:42:12Z')).toBe('15 Oct 2026 · 08:42:12 WIB')
  })

  test('supports a custom date/time separator', () => {
    expect(formatWibDateTime('2026-10-15T08:42:12+07:00', ', ')).toBe('15 Oct 2026, 08:42:12 WIB')
  })

  test('uses Indonesian month names in Indonesian, with the same clock and zone', () => {
    expect(formatWibDateTime('2026-10-14T21:14:09+07:00', ' · ', 'id')).toBe('14 Okt 2026 · 21:14:09 WIB')
    expect(formatWibDateTime('2026-08-05T01:00:00Z', ' · ', 'id')).toBe('05 Agu 2026 · 08:00:00 WIB')
  })
})

describe('formatWibShortDateTime', () => {
  test('drops the year and zone, and still converts to WIB', () => {
    expect(formatWibShortDateTime('2026-10-15T18:42:10+07:00')).toBe('15 Oct · 18:42:10')
    expect(formatWibShortDateTime('2026-11-06T20:05:00Z')).toBe('7 Nov · 03:05:00')
    expect(formatWibShortDateTime('2026-12-06T20:05:00Z', 'id')).toBe('7 Des · 03:05:00')
  })
})

describe('formatNumber', () => {
  test('uses the decimal mark of the chosen language', () => {
    expect(formatNumber(27.4, 1, translators.en)).toBe('27.4')
    expect(formatNumber(27.4, 1, translators.id)).toBe('27,4')
    expect(formatNumber(26, 1, translators.id)).toBe('26,0')
    expect(formatNumber(58.6, 0, translators.en)).toBe('59')
  })
})

describe('live data labels', () => {
  test('range presets read in both languages', () => {
    expect(rangeOptions.map((range) => translators.en(range.label))).toEqual([
      'Last 24 hours',
      'Last 7 days',
      'Last 30 days',
      'Last 90 days',
    ])
    expect(translators.id(rangeOptions[0].label)).toBe('24 jam terakhir')
  })

  test('a reference search accepts 4 to 8 hex characters with or without the prefix', () => {
    expect(parseRef('')).toBe('')
    expect(parseRef('  EVT-3F9A1C2B ')).toBe('3f9a1c2b')
    expect(parseRef('ev-3f9a')).toBe('3f9a')
    expect(parseRef('3f9')).toBeUndefined()
    expect(parseRef('door')).toBeUndefined()
    expect(parseRef('3f9a1c2b0')).toBeUndefined()
  })
})

describe('live device data', () => {
  const event = (patch: Partial<DeviceEventItem>): DeviceEventItem => ({
    id: '3f9a1c2b-0000-4000-8000-000000000000',
    ref: '3f9a1c2b',
    code: 'access.denied',
    severity: 'warning',
    source: 'esp32',
    payload: { method: 'pin' },
    occurred_at: null,
    received_at: '2026-12-03T01:00:00Z',
    evidence: [],
    smart_safe: { device_id: 'JB-SAFE-0001', deregistered: false },
    ...patch,
  })

  test('event titles and detail lines read in both languages', () => {
    expect(eventTitle('alarm.door_forced', translators.en)).toBe('Alarm: door forced open')
    expect(eventTitle('alarm.door_forced', translators.id)).toBe('Alarm: pintu dibuka paksa')
    expect(eventTitle('door.jammed', translators.en)).toBe('Event door.jammed')
    expect(eventDetail(event({}), translators.en)).toBe('ESP32 controller · PIN')
    expect(eventDetail(event({ code: 'alarm.shock', payload: { peak_g: 3.5 } }), translators.id)).toBe(
      'Pengendali ESP32 · Puncak 3,5 g',
    )
    expect(eventDetail(event({ source: 'server', payload: null }), translators.en)).toBe('Server')
    // Only rows of a deregistered SmartSafe name it (JB-014).
    const old = { smart_safe: { device_id: 'JB-SAFE-0001', deregistered: true } }
    expect(eventDetail(event(old), translators.en)).toBe('ESP32 controller · PIN · JB-SAFE-0001 (old safe)')
    expect(eventDetail(event({ ...old, source: 'server', payload: null }), translators.id)).toBe(
      'Server · JB-SAFE-0001 (brankas lama)',
    )
  })

  test('the live state follows the ESP32 Controller and the reading age', () => {
    const base: Overview = {
      smart_safe: {
        device_id: 'JB-SAFE-0001',
        name: 'SmartSafe',
        registration_status: 'active',
        registered_at: '2026-12-01T00:00:00Z',
        last_sync_at: null,
      },
      components: [{ kind: 'esp32', status: 'online', last_seen_at: null, firmware_version: null, rssi_dbm: null }],
      telemetry: {
        received_at: '2026-12-03T01:00:00Z',
        occurred_at: null,
        temperature_c: 25,
        humidity_pct: 50,
        door: 'closed',
        lock: 'locked',
        stale: false,
      },
      recent_events: [],
      last_24h: { events: { info: 0, warning: 0, critical: 0 }, photos: 0, upload_failures: 0 },
      latest_evidence: null,
    }
    expect(liveState(null)).toBe('loading')
    expect(liveState({ ...base, smart_safe: null })).toBe('not_registered')
    expect(liveState(base)).toBe('online')
    expect(liveState({ ...base, telemetry: { ...base.telemetry!, stale: true } })).toBe('stale')
    expect(liveState({ ...base, telemetry: null })).toBe('stale')
    expect(liveState({ ...base, components: [{ ...base.components[0]!, status: 'offline' }] })).toBe('offline')
    expect(liveState({ ...base, components: [] })).toBe('not_connected')
  })
})

