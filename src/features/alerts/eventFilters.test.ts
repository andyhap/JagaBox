import { describe, expect, test } from 'bun:test'
import { demoLogEvents } from './demoData'
import {
  defaultFilters,
  filterEvents,
  formatEventTime,
  isDefaultFilters,
  paginate,
} from './eventFilters'

const now = Date.parse('2026-10-27T12:00:00+07:00')

describe('filterEvents', () => {
  test('default filters keep all sample events within the last 30 days, oldest first', () => {
    const result = filterEvents(demoLogEvents, defaultFilters, now)
    expect(result).toHaveLength(8)
    expect(result[0].id).toBe('sample-01')
    expect(result.at(-1)?.id).toBe('sample-08')
  })

  test('search matches title, description, or source case-insensitively', () => {
    const byTitle = filterEvents(demoLogEvents, { ...defaultFilters, query: 'door' }, now)
    expect(byTitle.map((event) => event.id)).toEqual(['sample-03', 'sample-04'])

    const bySource = filterEvents(demoLogEvents, { ...defaultFilters, query: '  esp32-cam ' }, now)
    expect(bySource.map((event) => event.id)).toEqual(['sample-06'])

    const byDescription = filterEvents(demoLogEvents, { ...defaultFilters, query: 'ALERT RULE' }, now)
    expect(byDescription.map((event) => event.id)).toEqual(['sample-05', 'sample-07'])
  })

  test('type, severity, and source filters combine', () => {
    const result = filterEvents(
      demoLogEvents,
      { ...defaultFilters, type: 'access', severity: 'warning', source: 'RFID reader' },
      now,
    )
    expect(result.map((event) => event.id)).toEqual(['sample-08'])
  })

  test('date ranges are relative to now and exclude future events', () => {
    expect(filterEvents(demoLogEvents, { ...defaultFilters, range: 'last-7d' }, now)).toHaveLength(0)
    expect(filterEvents(demoLogEvents, { ...defaultFilters, range: 'all' }, now)).toHaveLength(8)

    const beforeSamples = Date.parse('2026-10-15T00:00:00+07:00')
    const result = filterEvents(demoLogEvents, { ...defaultFilters, range: 'all' }, beforeSamples)
    expect(result).toHaveLength(4)
  })

  test('no match returns an empty list', () => {
    expect(filterEvents(demoLogEvents, { ...defaultFilters, query: 'no such event' }, now)).toEqual([])
  })
})

describe('isDefaultFilters', () => {
  test('detects changes from the defaults', () => {
    expect(isDefaultFilters(defaultFilters)).toBe(true)
    expect(isDefaultFilters({ ...defaultFilters, severity: 'info' })).toBe(false)
  })
})

describe('paginate', () => {
  const items = Array.from({ length: 20 }, (_, index) => index + 1)

  test('slices pages and reports the page count', () => {
    expect(paginate(items, 1, 9)).toEqual({ items: [1, 2, 3, 4, 5, 6, 7, 8, 9], page: 1, pageCount: 3 })
    expect(paginate(items, 3, 9)).toEqual({ items: [19, 20], page: 3, pageCount: 3 })
  })

  test('clamps out-of-range pages and keeps one page for empty lists', () => {
    expect(paginate(items, 9, 9).page).toBe(3)
    expect(paginate(items, 0, 9).page).toBe(1)
    expect(paginate([], 2, 9)).toEqual({ items: [], page: 1, pageCount: 1 })
  })
})

describe('formatEventTime', () => {
  test('formats in WIB regardless of the input offset', () => {
    expect(formatEventTime('2026-10-14T21:14:09+07:00')).toBe('14 Oct 2026 · 21:14:09 WIB')
    expect(formatEventTime('2026-10-15T01:42:12Z')).toBe('15 Oct 2026 · 08:42:12 WIB')
  })
})
