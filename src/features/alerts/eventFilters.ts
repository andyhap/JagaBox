import type { DemoLogEvent, EventSeverity, EventType } from './demoData'

export type DateRangeId = 'last-24h' | 'last-7d' | 'last-30d' | 'all'

const HOUR = 60 * 60 * 1000

export const dateRanges: { id: DateRangeId; label: string; durationMs?: number }[] = [
  { id: 'last-24h', label: 'Last 24 hours', durationMs: 24 * HOUR },
  { id: 'last-7d', label: 'Last 7 days', durationMs: 7 * 24 * HOUR },
  { id: 'last-30d', label: 'Last 30 days', durationMs: 30 * 24 * HOUR },
  { id: 'all', label: 'All time' },
]

export type EventFilters = {
  query: string
  range: DateRangeId
  type: EventType | 'all'
  severity: EventSeverity | 'all'
  source: string
}

export const defaultFilters: EventFilters = {
  query: '',
  range: 'last-30d',
  type: 'all',
  severity: 'all',
  source: 'all',
}

export function isDefaultFilters(filters: EventFilters) {
  return (Object.keys(defaultFilters) as (keyof EventFilters)[]).every(
    (key) => filters[key] === defaultFilters[key],
  )
}

// Returns matching events in chronological order. `now` is passed in so the
// relative date ranges are testable.
export function filterEvents(events: DemoLogEvent[], filters: EventFilters, now: number) {
  const query = filters.query.trim().toLowerCase()
  const duration = dateRanges.find((range) => range.id === filters.range)?.durationMs
  const since = duration === undefined ? -Infinity : now - duration

  return events
    .filter((event) => {
      const time = Date.parse(event.occurredAt)
      if (time < since || time > now) return false
      if (filters.type !== 'all' && event.type !== filters.type) return false
      if (filters.severity !== 'all' && event.severity !== filters.severity) return false
      if (filters.source !== 'all' && event.source !== filters.source) return false
      if (!query) return true
      return [event.title, event.description, event.source].some((text) =>
        text.toLowerCase().includes(query),
      )
    })
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt))
}

export function paginate<T>(items: T[], page: number, pageSize: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))
  const current = Math.min(Math.max(1, page), pageCount)
  const start = (current - 1) * pageSize
  return { items: items.slice(start, start + pageSize), page: current, pageCount }
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

export function formatEventTime(iso: string) {
  const date = new Date(iso)
  return `${dateFormat.format(date)} · ${timeFormat.format(date)} WIB`
}
