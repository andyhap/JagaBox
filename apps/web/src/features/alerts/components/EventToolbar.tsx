import { ClearFiltersButton, SearchField, SelectField } from '../../../components/ui/FilterControls'
import type { EventSeverity, EventSource, RangeKey } from '../../../lib/api/endpoints'
import {
  eventCodes,
  eventSources,
  eventTitle,
  rangeOptions,
  severities,
  severityLabels,
  sourceLabels,
} from '../../../lib/deviceData'
import { useT } from '../../../lib/i18n'
import type { EventFilters } from '../eventFilters'

type EventToolbarProps = {
  filters: EventFilters
  canClear: boolean
  onChange: (patch: Partial<EventFilters>) => void
  onClear: () => void
}

export function EventToolbar({ filters, canClear, onChange, onClear }: EventToolbarProps) {
  const t = useT()
  return (
    <section className="filter-toolbar events-toolbar" aria-label={t('events.filterLabel')}>
      <SearchField
        label={t('events.search')}
        placeholder={t('events.searchPlaceholder')}
        value={filters.search}
        onChange={(search) => onChange({ search })}
      />

      <SelectField
        label={t('filters.dateRange')}
        value={filters.range}
        options={rangeOptions.map((range) => ({ value: range.id, label: t(range.label) }))}
        onChange={(value) => onChange({ range: value as RangeKey })}
      />

      <SelectField
        label={t('events.type')}
        value={filters.code}
        options={[
          { value: 'all', label: t('events.allTypes') },
          ...eventCodes.map((code) => ({ value: code, label: eventTitle(code, t) })),
        ]}
        onChange={(code) => onChange({ code })}
      />

      <SelectField
        label={t('events.severity')}
        value={filters.severity}
        options={[
          { value: 'all', label: t('events.allSeverities') },
          ...severities.map((severity) => ({ value: severity, label: t(severityLabels[severity]) })),
        ]}
        onChange={(value) => onChange({ severity: value as EventSeverity | 'all' })}
      />

      <SelectField
        label={t('events.source')}
        value={filters.source}
        options={[
          { value: 'all', label: t('events.allSources') },
          ...eventSources.map((source) => ({ value: source, label: t(sourceLabels[source]) })),
        ]}
        onChange={(value) => onChange({ source: value as EventSource | 'all' })}
      />

      <ClearFiltersButton disabled={!canClear} onClick={onClear} />
    </section>
  )
}
