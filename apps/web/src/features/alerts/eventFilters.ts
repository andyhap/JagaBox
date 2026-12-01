import { isWithinRange } from '../../lib/dateRanges'
import type { DateRangeId } from '../../lib/dateRanges'
import type { Translate } from '../../lib/i18n'
import { sourceLabels } from './demoData'
import type { DemoLogEvent, EventSeverity, EventSource, EventType } from './demoData'

export type EventFilters = {
  query: string
  range: DateRangeId
  type: EventType | 'all'
  severity: EventSeverity | 'all'
  source: EventSource | 'all'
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
// relative date ranges are testable. The selects compare codes; the search text
// matches the title, description, and source as shown in the chosen language.
export function filterEvents(events: DemoLogEvent[], filters: EventFilters, now: number, t: Translate) {
  const query = filters.query.trim().toLocaleLowerCase(t.locale)

  return events
    .filter((event) => {
      if (!isWithinRange(event.occurredAt, filters.range, now)) return false
      if (filters.type !== 'all' && event.type !== filters.type) return false
      if (filters.severity !== 'all' && event.severity !== filters.severity) return false
      if (filters.source !== 'all' && event.source !== filters.source) return false
      if (!query) return true
      return [t(event.title), t(event.description), t(sourceLabels[event.source])].some((text) =>
        text.toLocaleLowerCase(t.locale).includes(query),
      )
    })
    .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt))
}

/** The sources present in the events, sorted by their name in the chosen language. */
export function eventSources(events: DemoLogEvent[], t: Translate): EventSource[] {
  return [...new Set(events.map((event) => event.source))].sort((a, b) =>
    t(sourceLabels[a]).localeCompare(t(sourceLabels[b]), t.locale),
  )
}
