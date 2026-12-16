export type PageItem = number | 'gap-start' | 'gap-end'

const run = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index)

/**
 * Page numbers in a fixed number of slots (odd, 5 or more), so the bar keeps one width.
 * Seven: 1 2 3 4 5 … 16, 1 … 7 8 9 … 16, 1 … 12 13 14 15 16. Five: 1 2 3 … 16, 1 … 8 … 16.
 */
export function pageItems(page: number, pageCount: number, slots = 7): PageItem[] {
  if (pageCount <= slots) return run(1, pageCount)
  const edge = slots - 2
  const siblings = (slots - 5) / 2
  if (page < edge) return [...run(1, edge), 'gap-end', pageCount]
  if (page > pageCount - edge + 1) return [1, 'gap-start', ...run(pageCount - edge + 1, pageCount)]
  return [1, 'gap-start', ...run(page - siblings, page + siblings), 'gap-end', pageCount]
}

export const pageCountOf = (total: number, pageSize: number) => Math.max(1, Math.ceil(total / pageSize))
