import type { TelemetryTrend } from '../../lib/api/endpoints'
import { formatNumber } from '../../lib/formatNumber'
import type { MessageKey, Translate } from '../../lib/i18n'

// The 24-hour trend from GET /api/v1/smartsafe/telemetry/trend: 5-minute averages (JB-018).

export type TrendSeries = {
  id: 'temperature' | 'humidity'
  label: MessageKey
  /** Bucket averages with their time; buckets without a valid value are left out. */
  points: { at: number; value: number }[]
  min: number | null
  max: number | null
  since: number
  until: number
  formatValue: (value: number, t: Translate) => string
  formatRange: (value: number, t: Translate) => string
}

export function trendSeries(trend: TelemetryTrend): TrendSeries[] {
  const since = Date.parse(trend.since)
  const until = Date.parse(trend.until)
  const build = (
    id: TrendSeries['id'],
    label: MessageKey,
    pick: (point: TelemetryTrend['points'][number]) => { avg: number | null; min: number | null; max: number | null },
    digits: number,
    unit: string,
  ): TrendSeries => {
    const points = trend.points.flatMap((point) => {
      const value = pick(point).avg
      return value === null ? [] : [{ at: Date.parse(point.at), value }]
    })
    const mins = trend.points.map((point) => pick(point).min).filter((value): value is number => value !== null)
    const maxes = trend.points.map((point) => pick(point).max).filter((value): value is number => value !== null)
    return {
      id,
      label,
      points,
      min: mins.length ? Math.min(...mins) : null,
      max: maxes.length ? Math.max(...maxes) : null,
      since,
      until,
      formatValue: (value, t) => `${formatNumber(value, digits, t)}${unit === '%' ? '%' : ` ${unit}`}`,
      formatRange: (value, t) => `${formatNumber(value, digits, t)}${unit === '%' ? '%' : '°'}`,
    }
  }
  return [
    build('temperature', 'metric.temperature', (point) => point.temperature_c, 1, '°C'),
    build('humidity', 'metric.humidity', (point) => point.humidity_pct, 0, '%'),
  ]
}
