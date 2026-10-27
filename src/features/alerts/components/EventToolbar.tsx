import { ClearFiltersButton, SearchField, SelectField } from '../../../components/ui/FilterControls'
import { dateRanges } from '../../../lib/dateRanges'
import type { DateRangeId } from '../../../lib/dateRanges'
import { eventTypeLabels, severityLabels } from '../demoData'
import type { EventSeverity, EventType } from '../demoData'
import type { EventFilters } from '../eventFilters'

type EventToolbarProps = {
  filters: EventFilters
  sources: string[]
  canClear: boolean
  onChange: (patch: Partial<EventFilters>) => void
  onClear: () => void
}

export function EventToolbar({ filters, sources, canClear, onChange, onClear }: EventToolbarProps) {
  return (
    <section className="filter-toolbar events-toolbar" aria-label="Filter events">
      <SearchField
        label="Search events"
        placeholder="Search events, source, or message…"
        value={filters.query}
        onChange={(query) => onChange({ query })}
      />

      <SelectField
        label="Date range"
        value={filters.range}
        onChange={(value) => onChange({ range: value as DateRangeId })}
      >
        {dateRanges.map((range) => (
          <option key={range.id} value={range.id}>
            {range.label}
          </option>
        ))}
      </SelectField>

      <SelectField
        label="Event type"
        value={filters.type}
        onChange={(value) => onChange({ type: value as EventType | 'all' })}
      >
        <option value="all">All event types</option>
        {(Object.keys(eventTypeLabels) as EventType[]).map((type) => (
          <option key={type} value={type}>
            {eventTypeLabels[type]}
          </option>
        ))}
      </SelectField>

      <SelectField
        label="Severity"
        value={filters.severity}
        onChange={(value) => onChange({ severity: value as EventSeverity | 'all' })}
      >
        <option value="all">All severities</option>
        {(Object.keys(severityLabels) as EventSeverity[]).map((severity) => (
          <option key={severity} value={severity}>
            {severityLabels[severity]}
          </option>
        ))}
      </SelectField>

      <SelectField label="Source" value={filters.source} onChange={(value) => onChange({ source: value })}>
        <option value="all">All sources</option>
        {sources.map((source) => (
          <option key={source} value={source}>
            {source}
          </option>
        ))}
      </SelectField>

      <ClearFiltersButton disabled={!canClear} onClick={onClear} />
    </section>
  )
}
