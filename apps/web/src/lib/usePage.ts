import { useCallback, useEffect, useState } from 'react'
import { pageCountOf } from './pageItems'

/** The open page of a numbered list. New filters start again at page 1. */
export function usePage(filterKey: string) {
  const [stored, setStored] = useState({ key: filterKey, page: 1 })
  const page = stored.key === filterKey ? stored.page : 1
  const setPage = useCallback((next: number) => setStored({ key: filterKey, page: next }), [filterKey])
  return { page, setPage }
}

/**
 * Page count from the last known total, so the bar keeps its numbers while the next page loads.
 * Once a fresh total shows the open page is gone (rows deleted), it moves back to the last page.
 */
export function usePageCount(
  { page, setPage }: { page: number; setPage: (page: number) => void },
  total: number | undefined,
  pageSize: number,
  isFresh: boolean,
) {
  const lastPage = pageCountOf(total ?? 0, pageSize)
  useEffect(() => {
    if (isFresh && total !== undefined && page > lastPage) setPage(lastPage)
  }, [isFresh, total, page, lastPage, setPage])
  return Math.max(page, lastPage)
}
