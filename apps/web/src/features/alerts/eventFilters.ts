import { isWithinRange } from '../../lib/dateRanges'
import type { DateRangeId } from '../../lib/dateRanges'
import type { DemoLogEvent, EventSeverity, EventType } from './demoData'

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

  return events
    .filter((event) => {
      if (!isWithinRange(event.occurredAt, filters.range, now)) return false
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
