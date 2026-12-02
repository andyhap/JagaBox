import { useCallback, useState } from 'react'

// Cursor pages for the event log and the evidence gallery (JB-018 cursors). `cursors[i]` opens
// page i + 1 (page 1 has none). The Pagination shows the pages seen so far plus the next one the
// server announced. New filters start again at page 1.

type CursorState = { key: string; page: number; cursors: (string | undefined)[] }

const fresh = (key: string): CursorState => ({ key, page: 1, cursors: [undefined] })

export function useCursorPages(filterKey: string) {
  const [stored, setStored] = useState<CursorState>(() => fresh(filterKey))
  const state = stored.key === filterKey ? stored : fresh(filterKey)

  /** Records the next cursor that the answer for `page` carried. */
  const onPage = useCallback(
    (page: number, nextCursor: string | null) => {
      setStored((previous) => {
        const base = previous.key === filterKey ? previous : fresh(filterKey)
        if (base.page !== page) return base
        const cursors = base.cursors.slice(0, page)
        if (nextCursor) cursors[page] = nextCursor
        const same = cursors.length === base.cursors.length && cursors.every((cursor, index) => cursor === base.cursors[index])
        return same && base === previous ? previous : { ...base, cursors }
      })
    },
    [filterKey],
  )

  const setPage = useCallback(
    (page: number) =>
      setStored((previous) => {
        const base = previous.key === filterKey ? previous : fresh(filterKey)
        return page >= 1 && page <= base.cursors.length ? { ...base, page } : base
      }),
    [filterKey],
  )

  return {
    page: state.page,
    cursor: state.cursors[state.page - 1],
    pageCount: Math.max(state.page, state.cursors.length),
    setPage,
    onPage,
  }
}
