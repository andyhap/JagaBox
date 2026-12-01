import { isWithinRange } from '../../lib/dateRanges'
import type { DateRangeId } from '../../lib/dateRanges'
import type { Translate } from '../../lib/i18n'
import type { DemoEvidence, EvidenceTrigger, UploadStatus } from './demoData'

export type EvidenceFilters = {
  query: string
  range: DateRangeId
  trigger: EvidenceTrigger | 'all'
  status: UploadStatus | 'all'
}

export const defaultEvidenceFilters: EvidenceFilters = {
  query: '',
  range: 'last-30d',
  trigger: 'all',
  status: 'all',
}

export function isDefaultEvidenceFilters(filters: EvidenceFilters) {
  return (Object.keys(defaultEvidenceFilters) as (keyof EvidenceFilters)[]).every(
    (key) => filters[key] === defaultEvidenceFilters[key],
  )
}

// Keeps the gallery order of the source list. `now` is passed in for testability.
// The selects compare codes; the search text matches the ID and the texts as shown
// in the chosen language.
export function filterEvidence(items: DemoEvidence[], filters: EvidenceFilters, now: number, t: Translate) {
  const query = filters.query.trim().toLocaleLowerCase(t.locale)

  return items.filter((item) => {
    if (!isWithinRange(item.capturedAt, filters.range, now)) return false
    if (filters.trigger !== 'all' && item.trigger !== filters.trigger) return false
    if (filters.status !== 'all' && item.status !== filters.status) return false
    if (!query) return true
    const related = item.relatedEvent ? t(item.relatedEvent.label) : ''
    return [item.id, t(item.title), t(item.summary), related].some((text) =>
      text.toLocaleLowerCase(t.locale).includes(query),
    )
  })
}

export function summarizeEvidence(items: DemoEvidence[]) {
  return {
    total: items.length,
    linked: items.filter((item) => item.relatedEvent !== null).length,
    pending: items.filter((item) => item.status === 'pending').length,
  }
}
