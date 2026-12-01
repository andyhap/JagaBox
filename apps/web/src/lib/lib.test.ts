import { describe, expect, test } from 'bun:test'
import { dateRanges, isWithinRange } from './dateRanges'
import { demoMetrics } from './demoMetrics'
import { formatNumber } from './formatNumber'
import { formatWibDateTime, formatWibShortDateTime } from './formatTime'
import { translators } from './i18n/translate'
import { paginate } from './paginate'

describe('isWithinRange', () => {
  const now = Date.parse('2026-10-27T12:00:00+07:00')

  test('includes timestamps inside the range and excludes older or future ones', () => {
    expect(isWithinRange('2026-10-26T13:00:00+07:00', 'last-24h', now)).toBe(true)
    expect(isWithinRange('2026-10-26T11:00:00+07:00', 'last-24h', now)).toBe(false)
    expect(isWithinRange('2026-10-01T00:00:00+07:00', 'last-30d', now)).toBe(true)
    expect(isWithinRange('2026-10-28T00:00:00+07:00', 'all', now)).toBe(false)
    expect(isWithinRange('2020-01-01T00:00:00+07:00', 'all', now)).toBe(true)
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

describe('sample labels', () => {
  test('date ranges and key readings read in both languages', () => {
    expect(dateRanges.map((range) => translators.en(range.label))).toEqual([
      'Last 24 hours',
      'Last 7 days',
      'Last 30 days',
      'All time',
    ])
    expect(translators.id(dateRanges[0].label)).toBe('24 jam terakhir')
    expect(demoMetrics.map((metric) => translators.id(metric.label))).toEqual([
      'Status pintu',
      'Suhu',
      'Kelembapan',
      'Gerakan',
    ])
  })
})
