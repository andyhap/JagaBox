import { describe, expect, test } from 'bun:test'
import { translators } from '../../lib/i18n/translate'
import { demoLogEvents, eventTypeLabels, severityLabels, sourceLabels } from './demoData'
import { defaultFilters, eventSources, filterEvents, isDefaultFilters } from './eventFilters'
import type { EventFilters } from './eventFilters'

const now = Date.parse('2026-10-27T12:00:00+07:00')
const { en, id } = translators
const ids = (filters: Partial<EventFilters>, t = en, at = now) =>
  filterEvents(demoLogEvents, { ...defaultFilters, ...filters }, at, t).map((event) => event.id)

describe('filterEvents', () => {
  test('default filters keep all sample events within the last 30 days, oldest first', () => {
    const result = filterEvents(demoLogEvents, defaultFilters, now, en)
    expect(result).toHaveLength(8)
    expect(result[0].id).toBe('sample-01')
    expect(result.at(-1)?.id).toBe('sample-08')
  })

  test('search matches title, description, or source case-insensitively', () => {
    expect(ids({ query: 'door' })).toEqual(['sample-03', 'sample-04'])
    expect(ids({ query: '  esp32-cam ' })).toEqual(['sample-06'])
    expect(ids({ query: 'ALERT RULE' })).toEqual(['sample-05', 'sample-07'])
    expect(ids({ query: 'rfid reader' })).toEqual(['sample-01', 'sample-08'])
  })

  test('search matches the texts as shown in Indonesian', () => {
    expect(ids({ query: 'pintu' }, id)).toEqual(['sample-03', 'sample-04'])
    expect(ids({ query: 'ATURAN PERINGATAN' }, id)).toEqual(['sample-05', 'sample-07'])
    expect(ids({ query: 'pembaca rfid' }, id)).toEqual(['sample-01', 'sample-08'])
    // The English words are not shown in Indonesian, so they do not match.
    expect(ids({ query: 'door' }, id)).toEqual([])
  })

  test('type, severity, and source filters compare codes in either language', () => {
    for (const t of [en, id]) {
      expect(ids({ type: 'access', severity: 'warning', source: 'rfid' }, t)).toEqual(['sample-08'])
    }
  })

  test('date ranges are relative to now and exclude future events', () => {
    expect(ids({ range: 'last-7d' })).toHaveLength(0)
    expect(ids({ range: 'all' })).toHaveLength(8)
    expect(ids({ range: 'all' }, en, Date.parse('2026-10-15T00:00:00+07:00'))).toHaveLength(4)
  })

  test('no match returns an empty list', () => {
    expect(ids({ query: 'no such event' })).toEqual([])
  })
})

describe('eventSources', () => {
  test('lists each source once, sorted by its name in the chosen language', () => {
    expect(eventSources(demoLogEvents, en)).toEqual(['esp32', 'esp32cam', 'mpu6050', 'reed', 'rfid', 'sht31'])
    // "Pembaca RFID" and "Pengendali ESP32" sort after "MPU6050" in Indonesian.
    expect(eventSources(demoLogEvents, id)).toEqual(['esp32cam', 'mpu6050', 'rfid', 'esp32', 'reed', 'sht31'])
  })
})

describe('labels', () => {
  test('severity, type, and source labels read in both languages', () => {
    expect(en(severityLabels.critical)).toBe('Critical')
    expect(id(severityLabels.critical)).toBe('Kritis')
    expect(id(eventTypeLabels.environment)).toBe('Lingkungan')
    expect(en(sourceLabels.esp32)).toBe('ESP32 controller')
    expect(id(sourceLabels.esp32)).toBe('Pengendali ESP32')
    // Product codes stay as they are.
    expect(id(sourceLabels.esp32cam)).toBe('ESP32-CAM')
  })
})

describe('isDefaultFilters', () => {
  test('detects changes from the defaults', () => {
    expect(isDefaultFilters(defaultFilters)).toBe(true)
    expect(isDefaultFilters({ ...defaultFilters, severity: 'info' })).toBe(false)
  })
})
