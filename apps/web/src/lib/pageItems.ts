export type PageItem = number | 'gap-start' | 'gap-end'

// Seven slots at most, so the bar keeps one width: 1 2 3 4 5 … 16, 1 … 7 8 9 … 16, 1 … 12 13 14 15 16.
const SLOTS = 7

export function pageItems(page: number, pageCount: number): PageItem[] {
  if (pageCount <= SLOTS) return Array.from({ length: pageCount }, (_, index) => index + 1)
  const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index)
  if (page <= 4) return [...run(1, 5), 'gap-end', pageCount]
  if (page >= pageCount - 3) return [1, 'gap-start', ...run(pageCount - 4, pageCount)]
  return [1, 'gap-start', page - 1, page, page + 1, 'gap-end', pageCount]
}

export const pageCountOf = (total: number, pageSize: number) => Math.max(1, Math.ceil(total / pageSize))
