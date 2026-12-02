import { useT } from '../../../lib/i18n'
import type { TrendSeries } from '../trendSeries'

const WIB_TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

// Vertical band (0–1 of the plot height) each series occupies, as in the design reference.
const bands: Record<TrendSeries['id'], [number, number]> = { temperature: [0.16, 0.45], humidity: [0.27, 0.61] }

type TrendChartProps = { series: TrendSeries }

export function TrendChart({ series }: TrendChartProps) {
  const t = useT()
  const label = t(series.label)
  const { points, since, until } = series
  const latest = points.at(-1)
  const axisLabels = [since, (since + until) / 2, until].map((time) => WIB_TIME.format(time))

  if (!latest || series.min === null || series.max === null) {
    return (
      <figure className={`trend-chart trend-chart--${series.id}`}>
        <figcaption className="trend-chart__header">
          <span className="trend-chart__label">{label}</span>
          <span className="trend-chart__range">{t('monitoring.trends.noValues')}</span>
        </figcaption>
        <div className="trend-chart__box trend-chart__box--empty">
          <div className="trend-chart__plot" />
          <div className="trend-chart__axis" aria-hidden="true">
            {axisLabels.map((text, index) => (
              <span key={index}>{text}</span>
            ))}
          </div>
        </div>
      </figure>
    )
  }

  const low = series.formatRange(series.min, t)
  const high = series.formatRange(series.max, t)
  const span = series.max - series.min || 1
  const band = bands[series.id]
  const width = until - since || 1
  const coords = points.map((point) => ({
    x: Math.min(100, Math.max(0, ((point.at - since) / width) * 100)),
    y: (band[0] + (1 - (point.value - series.min!) / span) * (band[1] - band[0])) * 100,
  }))
  const end = coords.at(-1)!

  return (
    <figure className={`trend-chart trend-chart--${series.id}`}>
      <figcaption className="trend-chart__header">
        <span className="trend-chart__label">
          {label} · {series.formatValue(latest.value, t)}
        </span>
        <span className="trend-chart__range">
          {low} — {high}
        </span>
      </figcaption>

      <div
        className="trend-chart__box"
        role="img"
        aria-label={t('monitoring.trends.chartLabel', {
          series: label.toLocaleLowerCase(t.locale),
          min: low,
          max: high,
        })}
      >
        <div className="trend-chart__plot">
          <svg className="trend-chart__grid" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {[0, 50, 100].map((y) => (
              <line key={y} x1="0" x2="100" y1={y} y2={y} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          <svg className="trend-chart__line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={coords.map((point) => `${point.x},${point.y}`).join(' ')} vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="trend-chart__point" style={{ left: `${end.x}%`, top: `${end.y}%` }} aria-hidden="true" />
        </div>
        <div className="trend-chart__axis" aria-hidden="true">
          {axisLabels.map((text, index) => (
            <span key={index}>{text}</span>
          ))}
        </div>
      </div>
    </figure>
  )
}
