import { describe, expect, test } from 'bun:test'
import { demoLogEvents } from '../features/alerts/demoData'
import { filterEvents, defaultFilters } from '../features/alerts/eventFilters'
import { translators } from './i18n/translate'
import { moveSamplesToRecentDays } from './sampleDates'

const samples = [
  { id: 'a', at: '2026-10-14T21:14:09+07:00' },
  { id: 'b', at: '2026-10-15T10:28:42+07:00' },
]

describe('moveSamplesToRecentDays', () => {
  test('puts the newest sample within the last day and keeps clock times and gaps', () => {
    const now = Date.parse('2026-12-01T12:00:00+07:00')
    const moved = moveSamplesToRecentDays(samples, 'at', now)

    expect(moved.map((item) => item.at)).toEqual([
      new Date('2026-11-30T21:14:09+07:00').toISOString(),
      new Date('2026-12-01T10:28:42+07:00').toISOString(),
    ])
    const newest = Date.parse(moved[1].at)
    expect(newest).toBeLessThanOrEqual(now)
    expect(now - newest).toBeLessThan(24 * 60 * 60 * 1000)
  })

  test('leaves samples alone when the newest is already within the last day', () => {
    const now = Date.parse('2026-10-15T20:00:00+07:00')
    expect(moveSamplesToRecentDays(samples, 'at', now)).toEqual(samples)
  })

  test('moves samples back when the clock is earlier than the sample dates', () => {
    const now = Date.parse('2026-10-10T12:00:00+07:00')
    const moved = moveSamplesToRecentDays(samples, 'at', now)
    expect(Date.parse(moved[1].at)).toBeLessThanOrEqual(now)
  })

  test('does not change the original records or other fields', () => {
    const now = Date.parse('2027-03-01T09:00:00+07:00')
    const moved = moveSamplesToRecentDays(samples, 'at', now)
    expect(samples[0].at).toBe('2026-10-14T21:14:09+07:00')
    expect(moved.map((item) => item.id)).toEqual(['a', 'b'])
    expect(moveSamplesToRecentDays([], 'at', now)).toEqual([])
  })

  test('keeps every sample event in the default "Last 30 days" view months later', () => {
    const now = Date.parse('2027-06-01T08:00:00+07:00')
    const events = moveSamplesToRecentDays(demoLogEvents, 'occurredAt', now)
    expect(filterEvents(events, defaultFilters, now, translators.en)).toHaveLength(demoLogEvents.length)
  })
})
