import type { MessageKey } from './i18n'

export type DateRangeId = 'last-24h' | 'last-7d' | 'last-30d' | 'all'

const HOUR = 60 * 60 * 1000

export const dateRanges: { id: DateRangeId; label: MessageKey; durationMs?: number }[] = [
  { id: 'last-24h', label: 'dateRange.last24h', durationMs: 24 * HOUR },
  { id: 'last-7d', label: 'dateRange.last7d', durationMs: 7 * 24 * HOUR },
  { id: 'last-30d', label: 'dateRange.last30d', durationMs: 30 * 24 * HOUR },
  { id: 'all', label: 'dateRange.all' },
]

// True when the ISO timestamp falls inside the range ending at `now`.
// Timestamps after `now` are excluded. `now` is passed in to keep this testable.
export function isWithinRange(iso: string, range: DateRangeId, now: number) {
  const time = Date.parse(iso)
  const duration = dateRanges.find((item) => item.id === range)?.durationMs
  const since = duration === undefined ? -Infinity : now - duration
  return time >= since && time <= now
}
