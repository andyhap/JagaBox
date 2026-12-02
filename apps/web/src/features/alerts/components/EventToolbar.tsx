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
        onChange={(value) => onChange({ range: value as RangeKey })}
      >
        {rangeOptions.map((range) => (
          <option key={range.id} value={range.id}>
            {t(range.label)}
          </option>
        ))}
      </SelectField>

      <SelectField label={t('events.type')} value={filters.code} onChange={(code) => onChange({ code })}>
        <option value="all">{t('events.allTypes')}</option>
        {eventCodes.map((code) => (
          <option key={code} value={code}>
            {eventTitle(code, t)}
          </option>
        ))}
      </SelectField>

      <SelectField
        label={t('events.severity')}
        value={filters.severity}
        onChange={(value) => onChange({ severity: value as EventSeverity | 'all' })}
      >
        <option value="all">{t('events.allSeverities')}</option>
        {severities.map((severity) => (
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
        {eventSources.map((source) => (
          <option key={source} value={source}>
            {t(sourceLabels[source])}
          </option>
        ))}
      </SelectField>

      <ClearFiltersButton disabled={!canClear} onClick={onClear} />
    </section>
  )
}
