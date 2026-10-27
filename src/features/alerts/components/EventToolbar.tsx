import type { ReactNode } from 'react'
import { ChevronIcon, SearchIcon } from '../../../components/ui/icons'
import { eventTypeLabels, severityLabels } from '../demoData'
import type { EventSeverity, EventType } from '../demoData'
import { dateRanges } from '../eventFilters'
import type { DateRangeId, EventFilters } from '../eventFilters'

type SelectFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}

function SelectField({ label, value, onChange, children }: SelectFieldProps) {
  return (
    <label className="filter-field">
      <span className="filter-field__label">{label}</span>
      <select className="filter-field__select" value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
      <ChevronIcon className="filter-field__chevron" />
    </label>
  )
}

type EventToolbarProps = {
  filters: EventFilters
  sources: string[]
  canClear: boolean
  onChange: (patch: Partial<EventFilters>) => void
  onClear: () => void
}

export function EventToolbar({ filters, sources, canClear, onChange, onClear }: EventToolbarProps) {
  return (
    <section className="events-toolbar" aria-label="Filter events">
      <label className="search-field">
        <SearchIcon className="search-field__icon" />
        <span className="visually-hidden">Search events</span>
        <input
          className="search-field__input"
          type="search"
          placeholder="Search events, source, or message…"
          value={filters.query}
          onChange={(event) => onChange({ query: event.target.value })}
          autoComplete="off"
        />
      </label>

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

      <button type="button" className="events-toolbar__clear" onClick={onClear} disabled={!canClear}>
        Clear filters
      </button>
    </section>
  )
}
