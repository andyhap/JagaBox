import { ClearFiltersButton, SearchField, SelectField } from '../../../components/ui/FilterControls'
import { dateRanges } from '../../../lib/dateRanges'
import type { DateRangeId } from '../../../lib/dateRanges'
import { useT } from '../../../lib/i18n'
import { eventTypeLabels, severityLabels, sourceLabels } from '../demoData'
import type { EventSeverity, EventSource, EventType } from '../demoData'
import type { EventFilters } from '../eventFilters'

type EventToolbarProps = {
  filters: EventFilters
  sources: EventSource[]
  canClear: boolean
  onChange: (patch: Partial<EventFilters>) => void
  onClear: () => void
}

export function EventToolbar({ filters, sources, canClear, onChange, onClear }: EventToolbarProps) {
  const t = useT()
  return (
    <section className="filter-toolbar events-toolbar" aria-label={t('events.filterLabel')}>
      <SearchField
        label={t('events.search')}
        placeholder={t('events.searchPlaceholder')}
        value={filters.query}
        onChange={(query) => onChange({ query })}
      />

      <SelectField
        label={t('filters.dateRange')}
        value={filters.range}
        onChange={(value) => onChange({ range: value as DateRangeId })}
      >
        {dateRanges.map((range) => (
          <option key={range.id} value={range.id}>
            {t(range.label)}
          </option>
        ))}
      </SelectField>

      <SelectField
        label={t('events.type')}
        value={filters.type}
        onChange={(value) => onChange({ type: value as EventType | 'all' })}
      >
        <option value="all">{t('events.allTypes')}</option>
        {(Object.keys(eventTypeLabels) as EventType[]).map((type) => (
          <option key={type} value={type}>
            {t(eventTypeLabels[type])}
          </option>
        ))}
      </SelectField>

      <SelectField
        label={t('events.severity')}
        value={filters.severity}
        onChange={(value) => onChange({ severity: value as EventSeverity | 'all' })}
      >
        <option value="all">{t('events.allSeverities')}</option>
        {(Object.keys(severityLabels) as EventSeverity[]).map((severity) => (
          <option key={severity} value={severity}>
            {t(severityLabels[severity])}
          </option>
        ))}
      </SelectField>

      <SelectField
        label={t('events.source')}
        value={filters.source}
        onChange={(value) => onChange({ source: value as EventSource | 'all' })}
      >
        <option value="all">{t('events.allSources')}</option>
        {sources.map((source) => (
          <option key={source} value={source}>
            {t(sourceLabels[source])}
          </option>
        ))}
      </SelectField>

      <ClearFiltersButton disabled={!canClear} onClick={onClear} />
    </section>
  )
}
