import { isWithinRange } from '../../lib/dateRanges'
import type { DateRangeId } from '../../lib/dateRanges'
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
export function filterEvidence(items: DemoEvidence[], filters: EvidenceFilters, now: number) {
  const query = filters.query.trim().toLowerCase()

  return items.filter((item) => {
    if (!isWithinRange(item.capturedAt, filters.range, now)) return false
    if (filters.trigger !== 'all' && item.trigger !== filters.trigger) return false
    if (filters.status !== 'all' && item.status !== filters.status) return false
    if (!query) return true
    return [item.id, item.title, item.summary, item.relatedEvent?.label ?? ''].some((text) =>
      text.toLowerCase().includes(query),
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
