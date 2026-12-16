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
import { usePage, usePageCount } from '../../lib/usePage'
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
  const pages = usePage(filterKey)
  const { data, dataKey, error, loading, reload } = usePolling(
    () => fetchEvidence({ ...query, limit: PAGE_SIZE, page: pages.page }),
    `${filterKey}:${pages.page}`,
    pages.page === 1 ? LIVE_POLL_MS : 0,
  )
  const pageCount = usePageCount(pages, data?.total, PAGE_SIZE, !loading)

  // The last page stays on screen, dimmed, while the next one loads, so the page keeps its
  // height and the scroll position near the pagination.
  const items = data?.evidence ?? null
  const isStale = loading && items !== null
  // A first load that failed has no answer to show; the error and Try again sit above the layout.
  const failed = items === null && !loading && error !== null
  // Keep the chosen item while it is visible; otherwise inspect the first visible one.
  const selected = items?.find((item) => item.id === selectedId) ?? items?.[0] ?? null
  const summary = data?.summary

  const selectEvidence = (id: string) => {
    setSelectedId(id)
    // Touch layouts stack the detail panel under the whole gallery, so bring it into view.
    if (!window.matchMedia('(max-width: 1023px)').matches) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    document
      .querySelector('.evidence-detail')
      ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
  }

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
          options={rangeOptions.map((range) => ({ value: range.id, label: t(range.label) }))}
          onChange={(value) => updateFilters({ range: value as RangeKey })}
        />
        <SelectField
          label={t('evidence.trigger')}
          value={filters.reason}
          options={[
            { value: 'all', label: t('evidence.allTriggers') },
            ...reasons.map((reason) => ({ value: reason, label: t(reasonLabels[reason]) })),
          ]}
          onChange={(value) => updateFilters({ reason: value as AlarmReason | 'all' })}
        />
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
          <button type="button" className="button button--secondary" onClick={reload}>
            {t('common.tryAgain')}
          </button>
        </p>
      ) : null}
      <p className="visually-hidden" aria-live="polite">
        {notice || (items && !isStale ? t('evidence.liveSummary', { shown: items.length, page: pages.page }) : '')}
      </p>

      <div className="camera-layout">
        <section
          className={`gallery${isStale ? ' is-stale' : ''}`}
          aria-label={t('evidence.galleryTitle')}
          aria-busy={loading && !failed}
        >
          {items === null ? (
            <div className="gallery-empty">
              <p className="gallery-empty__text">{t(failed ? 'live.loadFailed' : 'common.loading')}</p>
            </div>
          ) : items.length === 0 ? (
            <div className="gallery-empty">
              <p className="gallery-empty__title">{t('evidence.emptyTitle')}</p>
              <p className="gallery-empty__text">{t('evidence.emptyText')}</p>
              <button type="button" className="button button--secondary" onClick={clearFilters}>
                {t('filters.clear')}
              </button>
            </div>
          ) : (
            <ul className="gallery__grid" key={dataKey ?? ''}>
              {items.map((item, index) => (
                <EvidenceCard
                  key={item.id}
                  item={item}
                  index={index}
                  selected={item.id === selected?.id}
                  onSelect={selectEvidence}
                />
              ))}
            </ul>
          )}
        </section>

        <EvidenceDetail
          item={selected}
          emptyText={t(
            items === null ? (failed ? 'live.loadFailed' : 'common.loading') : items.length === 0 ? 'evidence.noneToInspect' : 'evidence.noneSelectedText',
          )}
          canDelete={user?.role === 'master'}
          onDelete={setDeleting}
        />
      </div>

      <div className="camera-bottom">
        <footer className="page-footer">{t('evidence.footer')}</footer>
        <Pagination
          page={pages.page}
          pageCount={pageCount}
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
