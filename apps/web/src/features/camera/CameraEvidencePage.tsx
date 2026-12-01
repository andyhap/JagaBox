import { useMemo, useState } from 'react'
import { PageHeader } from '../../components/layout/PageHeader'
import { ClearFiltersButton, SearchField, SelectField } from '../../components/ui/FilterControls'
import { Pagination } from '../../components/ui/Pagination'
import { dateRanges } from '../../lib/dateRanges'
import { useT } from '../../lib/i18n'
import type { MessageKey } from '../../lib/i18n'
import type { DateRangeId } from '../../lib/dateRanges'
import { paginate } from '../../lib/paginate'
import { moveSamplesToRecentDays } from '../../lib/sampleDates'
import { EvidenceCard } from './components/EvidenceCard'
import { EvidenceDetail } from './components/EvidenceDetail'
import { demoEvidence, triggerLabels, uploadStatusLabels } from './demoData'
import type { EvidenceTrigger, UploadStatus } from './demoData'
import {
  defaultEvidenceFilters,
  filterEvidence,
  isDefaultEvidenceFilters,
  summarizeEvidence,
} from './evidenceFilters'
import type { EvidenceFilters } from './evidenceFilters'
import './CameraEvidence.css'

// Matches the 3 × 2 gallery in the 1440 × 1080 reference frame.
const PAGE_SIZE = 6

const summary = summarizeEvidence(demoEvidence)

const summaryCards: { label: MessageKey; value: number; caption: MessageKey }[] = [
  { label: 'evidence.items', value: summary.total, caption: 'evidence.itemsCaption' },
  { label: 'evidence.linked', value: summary.linked, caption: 'evidence.linkedCaption' },
  { label: 'evidence.pending', value: summary.pending, caption: 'evidence.pendingCaption' },
]

export function CameraEvidencePage() {
  const t = useT()
  const [filters, setFilters] = useState<EvidenceFilters>(defaultEvidenceFilters)
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState('EV-0268')
  // Relative date ranges are evaluated against the time the page was opened.
  const [now] = useState(() => Date.now())
  // The sample items keep their design dates, so move them to the last few days.
  const evidence = useMemo(() => moveSamplesToRecentDays(demoEvidence, 'capturedAt', now), [now])

  const matches = useMemo(() => filterEvidence(evidence, filters, now, t), [evidence, filters, now, t])
  const current = paginate(matches, page, PAGE_SIZE)
  // Keep the chosen item while it is visible; otherwise inspect the first visible one.
  const selected =
    current.items.find((item) => item.id === selectedId) ?? current.items[0] ?? null

  const updateFilters = (patch: Partial<EvidenceFilters>) => {
    setFilters((previous) => ({ ...previous, ...patch }))
    setPage(1)
  }

  const clearFilters = () => {
    setFilters(defaultEvidenceFilters)
    setPage(1)
  }

  return (
    <div className="page camera">
      <PageHeader title={t('page.cameraEvidence')} subtitle={t('evidence.subtitle')} />

      <section className="camera-summary" aria-label={t('evidence.summaryLabel')}>
        {summaryCards.map((card) => (
          <article key={card.label} className="summary-card">
            <h2 className="summary-card__label">{t(card.label)}</h2>
            <p className="summary-card__body">
              <span className="summary-card__value">{String(card.value).padStart(2, '0')}</span>
              <span className="summary-card__caption">{t(card.caption)}</span>
            </p>
          </article>
        ))}
      </section>

      <section className="filter-toolbar camera-toolbar" aria-label={t('evidence.filterLabel')}>
        <SearchField
          label={t('evidence.search')}
          placeholder={t('evidence.searchPlaceholder')}
          value={filters.query}
          onChange={(query) => updateFilters({ query })}
        />
        <SelectField
          label={t('filters.dateRange')}
          value={filters.range}
          onChange={(value) => updateFilters({ range: value as DateRangeId })}
        >
          {dateRanges.map((range) => (
            <option key={range.id} value={range.id}>
              {t(range.label)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('evidence.trigger')}
          value={filters.trigger}
          onChange={(value) => updateFilters({ trigger: value as EvidenceTrigger | 'all' })}
        >
          <option value="all">{t('evidence.allTriggers')}</option>
          {(Object.keys(triggerLabels) as EvidenceTrigger[]).map((trigger) => (
            <option key={trigger} value={trigger}>
              {t(triggerLabels[trigger])}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('evidence.uploadStatus')}
          value={filters.status}
          onChange={(value) => updateFilters({ status: value as UploadStatus | 'all' })}
        >
          <option value="all">{t('evidence.allStatuses')}</option>
          {(Object.keys(uploadStatusLabels) as UploadStatus[]).map((status) => (
            <option key={status} value={status}>
              {t(uploadStatusLabels[status])}
            </option>
          ))}
        </SelectField>
        <ClearFiltersButton disabled={isDefaultEvidenceFilters(filters)} onClick={clearFilters} />
      </section>

      <p className="visually-hidden" aria-live="polite">
        {t('evidence.liveSummary', {
          shown: matches.length,
          total: demoEvidence.length,
          page: current.page,
          pages: current.pageCount,
        })}
      </p>

      <div className="camera-layout">
        {/* The heading sits outside the section so the detail panel lines up with the cards. */}
        <div className="gallery-head">
          <h2 className="gallery__title" id="gallery-title">
            {t('evidence.galleryTitle')}
          </h2>
          <p className="gallery__subtitle">{t('evidence.gallerySubtitle')}</p>
        </div>

        <section className="gallery" aria-labelledby="gallery-title">
          {current.items.length === 0 ? (
            <div className="gallery-empty">
              <p className="gallery-empty__title">{t('evidence.emptyTitle')}</p>
              <p className="gallery-empty__text">{t('evidence.emptyText')}</p>
              <button type="button" className="button button--ghost" onClick={clearFilters}>
                {t('filters.clear')}
              </button>
            </div>
          ) : (
            <ul className="gallery__grid" key={`${JSON.stringify(filters)}:${current.page}`}>
              {current.items.map((item, index) => (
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

        <EvidenceDetail item={selected} />
      </div>

      <div className="camera-bottom">
        <footer className="page-footer">{t('evidence.footer')}</footer>
        <Pagination
          page={current.page}
          pageCount={current.pageCount}
          onChange={setPage}
          label={t('evidence.pagesLabel')}
          meta={t('pagination.perPage', { n: PAGE_SIZE })}
        />
      </div>
    </div>
  )
}
