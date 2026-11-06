const DAY = 24 * 60 * 60 * 1000

/**
 * Moves sample records forward (or back) by whole days so the newest one falls within
 * the day before `now`. The demo data keeps the dates of its design reference, which
 * would otherwise age out of relative filters such as "Last 30 days". Clock times stay
 * as designed, and the gaps between records are unchanged.
 */
export function moveSamplesToRecentDays<K extends string, T extends Record<K, string>>(
  items: readonly T[],
  key: K,
  now: number,
): T[] {
  if (items.length === 0) return []
  const newest = Math.max(...items.map((item) => Date.parse(item[key])))
  const shift = Math.floor((now - newest) / DAY) * DAY
  if (shift === 0) return [...items]
  return items.map((item) => ({ ...item, [key]: new Date(Date.parse(item[key]) + shift).toISOString() }))
}
