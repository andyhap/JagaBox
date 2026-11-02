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
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)

  return (
    <nav className="pagination" aria-label={label}>
      <button
        type="button"
        className="pagination__button pagination__button--prev"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronIcon className="pagination__chevron" />
      </button>
      {pages.map((number) => (
        <button
          key={number}
          type="button"
          className={`pagination__button${number === page ? ' is-current' : ''}`}
          onClick={() => onChange(number)}
          aria-current={number === page ? 'page' : undefined}
          aria-label={`Page ${number}`}
        >
          {number}
        </button>
      ))}
      <button
        type="button"
        className="pagination__button pagination__button--next"
        onClick={() => onChange(page + 1)}
        disabled={page >= pageCount}
        aria-label="Next page"
      >
        <ChevronIcon className="pagination__chevron" />
      </button>
      {meta && <span className="pagination__meta">{meta}</span>}
    </nav>
  )
}
