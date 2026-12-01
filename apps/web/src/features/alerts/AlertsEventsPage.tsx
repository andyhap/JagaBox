import { useMemo, useState } from 'react'
import { PageHeader } from '../../components/layout/PageHeader'
import { Pagination } from '../../components/ui/Pagination'
import { useT } from '../../lib/i18n'
import { paginate } from '../../lib/paginate'
import { EventTable } from './components/EventTable'
import { EventToolbar } from './components/EventToolbar'
import { moveSamplesToRecentDays } from '../../lib/sampleDates'
import { demoLogEvents } from './demoData'
import { defaultFilters, eventSources, filterEvents, isDefaultFilters } from './eventFilters'
import type { EventFilters } from './eventFilters'
import './AlertsEvents.css'

// Matches the nine rows visible in the 1440 × 1080 reference frame.
const PAGE_SIZE = 9

// Other pages can link here with ?q=<search text> to open a pre-filtered log. The text
// is in the language the link was made in, which is the chosen one.
function getInitialFilters(): EventFilters {
  const query = new URLSearchParams(window.location.search).get('q')?.slice(0, 100) ?? ''
  return { ...defaultFilters, query }
}

export function AlertsEventsPage() {
  const t = useT()
  const [filters, setFilters] = useState<EventFilters>(getInitialFilters)
  const [page, setPage] = useState(1)
  // Relative date ranges are evaluated against the time the page was opened.
  const [now] = useState(() => Date.now())
  // The sample rows keep their design dates, so move them to the last few days.
  const events = useMemo(() => moveSamplesToRecentDays(demoLogEvents, 'occurredAt', now), [now])
  const sources = useMemo(() => eventSources(demoLogEvents, t), [t])

  const matches = useMemo(() => filterEvents(events, filters, now, t), [events, filters, now, t])
  const current = paginate(matches, page, PAGE_SIZE)

  const updateFilters = (patch: Partial<EventFilters>) => {
    setFilters((previous) => ({ ...previous, ...patch }))
    setPage(1)
  }

  const clearFilters = () => {
    setFilters(defaultFilters)
    setPage(1)
  }

  return (
    <div className="page events">
      <PageHeader title={t('events.title')} subtitle={t('events.subtitle')} />

      <EventToolbar
        filters={filters}
        sources={sources}
        canClear={!isDefaultFilters(filters)}
        onChange={updateFilters}
        onClear={clearFilters}
      />

      <p className="visually-hidden" aria-live="polite">
        {t('events.liveSummary', {
          shown: matches.length,
          total: demoLogEvents.length,
          page: current.page,
          pages: current.pageCount,
        })}
      </p>

      <EventTable
        events={current.items}
        viewKey={`${JSON.stringify(filters)}:${current.page}`}
        onClearFilters={clearFilters}
      />

      <div className="events-bottom">
        <footer className="page-footer">{t('common.footerPreview')}</footer>
        <Pagination
          page={current.page}
          pageCount={current.pageCount}
          onChange={setPage}
          label={t('events.pagesLabel')}
        />
      </div>
    </div>
  )
}
