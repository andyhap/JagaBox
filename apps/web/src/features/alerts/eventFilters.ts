import type { EventSeverity, EventSource, RangeKey } from '../../lib/api/endpoints'

// The Alerts & Events filters (JB-020); the server applies them (api-contracts.md, section 3).

export type EventFilters = {
  search: string
  range: RangeKey
  code: string
  severity: EventSeverity | 'all'
  source: EventSource | 'all'
}

export const defaultFilters: EventFilters = { search: '', range: '30d', code: 'all', severity: 'all', source: 'all' }
