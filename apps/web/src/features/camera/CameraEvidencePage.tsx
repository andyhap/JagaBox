import { useEffect, useState } from 'react'
import { PageHeader } from '../../components/layout/PageHeader'
import { ClearFiltersButton, SearchField, SelectField } from '../../components/ui/FilterControls'
import { Pagination } from '../../components/ui/Pagination'
import { errorMessage } from '../../lib/api/client'
import { fetchEvidence } from '../../lib/api/endpoints'
import type { AlarmReason, EvidenceItem, RangeKey } from '../../lib/api/endpoints'
import { evidenceRef, parseRef, rangeOptions, reasonLabels, reasons } from '../../lib/deviceData'
import { useT } from '../../lib/i18n'
import { followLink } from '../../lib/router'
import { useCurrentUser } from '../../lib/session'
import { useCursorPages } from '../../lib/useCursorPages'
import { LIVE_POLL_MS, usePolling } from '../../lib/usePolling'
import { DeleteEvidenceModal } from './components/DeleteEvidenceModal'
import { EvidenceCard } from './components/EvidenceCard'
import { EvidenceDetail } from './components/EvidenceDetail'
import '../../components/ui/LiveData.css'
import './CameraEvidence.css'

// Matches the 3 × 2 gallery in the 1440 × 1080 reference frame.
const PAGE_SIZE = 6
const FAILURES_PATH = '/alerts-events?code=camera.upload_failed&range=24h'

type EvidenceFilters = { search: string; range: RangeKey; reason: AlarmReason | 'all' }
const defaultFilters: EvidenceFilters = { search: '', range: '30d', reason: 'all' }

// Other pages link here with ?ref=<photo reference>.
function initialFilters(): EvidenceFilters {
  const ref = new URLSearchParams(window.location.search).get('ref')
  return { ...defaultFilters, search: ref?.slice(0, 20) ?? '', ...(ref && { range: '90d' as const }) }
}

export function CameraEvidencePage() {
  const t = useT()
  const user = useCurrentUser()
  const [filters, setFilters] = useState<EvidenceFilters>(initialFilters)
  const [ref, setRef] = useState(() => parseRef(filters.search) ?? '')
  const parsed = parseRef(filters.search)
  useEffect(() => {
    if (parsed === undefined) return
    const timer = setTimeout(() => setRef(parsed), 300)
    return () => clearTimeout(timer)
  }, [parsed])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<EvidenceItem | null>(null)
  const [notice, setNotice] = useState('')

  const query = {
    range: filters.range,
    ...(filters.reason !== 'all' && { reason: filters.reason }),
    ...(ref && { ref }),
  }
  const filterKey = JSON.stringify(query)
  const pages = useCursorPages(filterKey)
  const { data, error, loading, reload } = usePolling(
    () => fetchEvidence({ ...query, limit: PAGE_SIZE, ...(pages.cursor && { cursor: pages.cursor }) }),
    `${filterKey}:${pages.page}:${pages.cursor ?? ''}`,
    pages.page === 1 ? LIVE_POLL_MS : 0,
  )
  const { onPage, page } = pages
  useEffect(() => {
    if (data && !loading) onPage(page, data.next_cursor)
  }, [data, loading, onPage, page])

  const items = loading ? null : (data?.evidence ?? null)
  // Keep the chosen item while it is visible; otherwise inspect the first visible one.
  const selected = items?.find((item) => item.id === selectedId) ?? items?.[0] ?? null
  const summary = data?.summary

  const updateFilters = (patch: Partial<EvidenceFilters>) => setFilters((previous) => ({ ...previous, ...patch }))
  const clearFilters = () => {
    setFilters(defaultFilters)
    setRef('')
  }
  const isDefault = JSON.stringify(filters) === JSON.stringify(defaultFilters)

  const cards = [
    { id: 'photos', label: t('evidence.items'), value: summary?.photos, caption: t('evidence.itemsCaption') },
    { id: 'linked', label: t('evidence.linked'), value: summary?.linked, caption: t('evidence.linkedCaption') },
  ]

  return (
    <div className="page camera">
      <PageHeader title={t('page.cameraEvidence')} subtitle={t('evidence.subtitle')} />

      <section className="camera-summary" aria-label={t('evidence.summaryLabel')}>
        {cards.map((card) => (
          <article key={card.id} className="summary-card">
            <h2 className="summary-card__label">{card.label}</h2>
            <p className="summary-card__body">
              <span className="summary-card__value">{card.value === undefined ? '—' : String(card.value).padStart(2, '0')}</span>
              <span className="summary-card__caption">{card.caption}</span>
            </p>
          </article>
        ))}
        <a className="summary-card summary-card--link" href={FAILURES_PATH} onClick={(event) => followLink(event, FAILURES_PATH)}>
          <h2 className="summary-card__label">{t('evidence.uploadFailures')}</h2>
          <p className="summary-card__body">
            <span className="summary-card__value">
              {summary ? String(summary.upload_failures_24h).padStart(2, '0') : '—'}
            </span>
            <span className="summary-card__caption">{t('evidence.uploadFailuresCaption')}</span>
          </p>
        </a>
      </section>

      <section className="filter-toolbar camera-toolbar" aria-label={t('evidence.filterLabel')}>
        <SearchField
          label={t('evidence.search')}
          placeholder={t('evidence.searchPlaceholder')}
          value={filters.search}
          onChange={(search) => updateFilters({ search })}
        />
        <SelectField
          label={t('filters.dateRange')}
          value={filters.range}
          onChange={(value) => updateFilters({ range: value as RangeKey })}
        >
          {rangeOptions.map((range) => (
            <option key={range.id} value={range.id}>
              {t(range.label)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('evidence.trigger')}
          value={filters.reason}
          onChange={(value) => updateFilters({ reason: value as AlarmReason | 'all' })}
        >
          <option value="all">{t('evidence.allTriggers')}</option>
          {reasons.map((reason) => (
            <option key={reason} value={reason}>
              {t(reasonLabels[reason])}
            </option>
          ))}
        </SelectField>
        <ClearFiltersButton disabled={isDefault} onClick={clearFilters} />
      </section>

      {parsed === undefined && (
        <p className="ref-search__hint" role="status">
          {t('events.refHint')}
        </p>
      )}

      {error ? (
        <p className="live-error" role="alert">
          {errorMessage(error, t)}{' '}
          <button type="button" className="button button--ghost" onClick={reload}>
            {t('common.tryAgain')}
          </button>
        </p>
      ) : null}
      <p className="visually-hidden" aria-live="polite">
        {notice || (items ? t('evidence.liveSummary', { shown: items.length, page: pages.page }) : '')}
      </p>

      <div className="camera-layout">
        {/* The heading sits outside the section so the detail panel lines up with the cards. */}
        <div className="gallery-head">
          <h2 className="gallery__title" id="gallery-title">
            {t('evidence.galleryTitle')}
          </h2>
          <p className="gallery__subtitle">{t('evidence.gallerySubtitle')}</p>
        </div>

        <section className="gallery" aria-labelledby="gallery-title" aria-busy={items === null}>
          {items === null ? (
            <div className="gallery-empty">
              <p className="gallery-empty__text">{t('common.loading')}</p>
            </div>
          ) : items.length === 0 ? (
            <div className="gallery-empty">
              <p className="gallery-empty__title">{t('evidence.emptyTitle')}</p>
              <p className="gallery-empty__text">{t('evidence.emptyText')}</p>
              <button type="button" className="button button--ghost" onClick={clearFilters}>
                {t('filters.clear')}
              </button>
            </div>
          ) : (
            <ul className="gallery__grid" key={`${filterKey}:${pages.page}`}>
              {items.map((item, index) => (
                <EvidenceCard
                  key={item.id}
                  item={item}
                  index={index}
                  selected={item.id === selected?.id}
                  onSelect={setSelectedId}
                />
              ))}
            </ul>
          )}
        </section>

        <EvidenceDetail item={selected} canDelete={user?.role === 'master'} onDelete={setDeleting} />
      </div>

      <div className="camera-bottom">
        <footer className="page-footer">{t('evidence.footer')}</footer>
        <Pagination
          page={pages.page}
          pageCount={pages.pageCount}
          onChange={pages.setPage}
          label={t('evidence.pagesLabel')}
          meta={t('pagination.perPage', { n: PAGE_SIZE })}
        />
      </div>

      {deleting && (
        <DeleteEvidenceModal
          item={deleting}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setNotice(t('evidence.deleted', { id: evidenceRef(deleting.ref) }))
            setDeleting(null)
            setSelectedId(null)
            reload()
          }}
        />
      )}
    </div>
  )
}
