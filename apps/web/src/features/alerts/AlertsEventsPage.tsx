import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/layout/PageHeader'
import { Pagination } from '../../components/ui/Pagination'
import { errorMessage } from '../../lib/api/client'
import { fetchEvents } from '../../lib/api/endpoints'
import { eventCodes, isRange, parseRef } from '../../lib/deviceData'
import { useT } from '../../lib/i18n'
import { usePage, usePageCount } from '../../lib/usePage'
import { LIVE_POLL_MS, useNow, usePolling } from '../../lib/usePolling'
import { EventTable } from './components/EventTable'
import { EventToolbar } from './components/EventToolbar'
import { defaultFilters } from './eventFilters'
import type { EventFilters } from './eventFilters'
import '../../components/ui/LiveData.css'
import './AlertsEvents.css'

// Matches the nine rows visible in the 1440 × 1080 reference frame.
const PAGE_SIZE = 9

// Other pages link here with ?ref=<reference>, ?code=<event code>, and ?range=<preset>.
function initialFilters(): EventFilters {
  const params = new URLSearchParams(window.location.search)
  const code = params.get('code')
  const range = params.get('range')
  return {
    ...defaultFilters,
    search: params.get('ref')?.slice(0, 20) ?? '',
    ...(code && (eventCodes as readonly string[]).includes(code) && { code }),
    ...(isRange(range) && { range }),
  }
}

export function AlertsEventsPage() {
  const t = useT()
  const now = useNow()
  const [filters, setFilters] = useState<EventFilters>(initialFilters)
  // The last reference that parsed; a half-typed one keeps the previous result.
  const [ref, setRef] = useState(() => parseRef(filters.search) ?? '')
  const parsed = parseRef(filters.search)
  useEffect(() => {
    if (parsed === undefined) return
    const timer = setTimeout(() => setRef(parsed), 300)
    return () => clearTimeout(timer)
  }, [parsed])

  const query = {
    range: filters.range,
    ...(filters.code !== 'all' && { code: filters.code }),
    ...(filters.severity !== 'all' && { severity: filters.severity }),
    ...(filters.source !== 'all' && { source: filters.source }),
    ...(ref && { ref }),
  }
  const filterKey = JSON.stringify(query)
  const pages = usePage(filterKey)
  const { data, dataKey, error, loading, reload } = usePolling(
    () => fetchEvents({ ...query, limit: PAGE_SIZE, page: pages.page }),
    `${filterKey}:${pages.page}`,
    // Only the newest page refreshes by itself.
    pages.page === 1 ? LIVE_POLL_MS : 0,
  )
  const pageCount = usePageCount(pages, data?.total, PAGE_SIZE, !loading)

  const updateFilters = (patch: Partial<EventFilters>) => setFilters((previous) => ({ ...previous, ...patch }))
  const clearFilters = () => {
    setFilters(defaultFilters)
    setRef('')
  }
  const isDefault = JSON.stringify(filters) === JSON.stringify(defaultFilters)
  // The last page stays on screen, dimmed, while the next one loads, so the page keeps its height.
  const events = data?.events ?? null
  const isStale = loading && events !== null

  return (
    <div className="page events">
      <PageHeader title={t('events.title')} subtitle={t('events.subtitle')} />

      <EventToolbar
        filters={filters}
        canClear={!isDefault}
        onChange={updateFilters}
        onClear={clearFilters}
      />

      {parsed === undefined && (
        <p className="ref-search__hint" role="status">
          {t('events.refHint')}
        </p>
      )}

      {error ? (
        <p className="live-error" role="alert">
          {errorMessage(error, t)}{' '}
          <button type="button" className="button button--secondary" onClick={reload}>
            {t('common.tryAgain')}
          </button>
        </p>
      ) : null}

      <p className="visually-hidden" aria-live="polite">
        {events && !isStale ? t('events.liveSummary', { shown: events.length, page: pages.page }) : ''}
      </p>

      <EventTable
        events={events}
        failed={events === null && !loading && error !== null}
        isStale={isStale}
        now={now}
        viewKey={dataKey ?? ''}
        onClearFilters={clearFilters}
      />

      <div className="events-bottom">
        <footer className="page-footer">{t('common.footer')}</footer>
        <Pagination page={pages.page} pageCount={pageCount} onChange={pages.setPage} label={t('events.pagesLabel')} />
      </div>
    </div>
  )
}
