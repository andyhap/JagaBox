import { useT } from '../../lib/i18n'
import { pageItems } from '../../lib/pageItems'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { ChevronIcon } from './icons'
import './Pagination.css'

type PaginationProps = {
  page: number
  pageCount: number
  onChange: (page: number) => void
  label: string
  // Optional trailing text such as "6 / page".
  meta?: string
}

export function Pagination({ page, pageCount, onChange, label, meta }: PaginationProps) {
  const t = useT()
  // Seven slots need about 28rem; narrower screens get five so the bar stays on one row.
  const slots = useMediaQuery('(max-width: 640px)') ? 5 : 7

  return (
    <nav className="pagination" aria-label={label}>
      <button
        type="button"
        className="pagination__button pagination__button--prev"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label={t('pagination.previous')}
      >
        <ChevronIcon className="pagination__chevron" />
      </button>
      {pageItems(page, pageCount, slots).map((item) =>
        typeof item === 'number' ? (
          <button
            key={item}
            type="button"
            className={`pagination__button${item === page ? ' is-current' : ''}`}
            onClick={() => onChange(item)}
            aria-current={item === page ? 'page' : undefined}
            aria-label={t('pagination.page', { n: item })}
          >
            {item}
          </button>
        ) : (
          <span key={item} className="pagination__gap" aria-hidden="true">
            …
          </span>
        ),
      )}
      <button
        type="button"
        className="pagination__button pagination__button--next"
        onClick={() => onChange(page + 1)}
        disabled={page >= pageCount}
        aria-label={t('pagination.next')}
      >
        <ChevronIcon className="pagination__chevron" />
      </button>
      {meta && <span className="pagination__meta">{meta}</span>}
    </nav>
  )
}
