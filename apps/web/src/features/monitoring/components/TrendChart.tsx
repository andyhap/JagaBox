import type { CSSProperties } from 'react'
import { useT } from '../../../lib/i18n'
import type { TrendSeries } from '../demoData'

type TrendChartProps = {
  series: TrendSeries
}

const axisLabels = ['00:00', '12:00', '24:00']

export function TrendChart({ series }: TrendChartProps) {
  const t = useT()
  const { values, band } = series
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const latest = values[values.length - 1]
  const label = t(series.label)
  const low = series.formatRange(min, t)
  const high = series.formatRange(max, t)

  // Plot coordinates in percent of the plot area.
  const points = values.map((value, index) => ({
    x: (index / (values.length - 1)) * 100,
    y: (band[0] + (1 - (value - min) / span) * (band[1] - band[0])) * 100,
  }))
  const polyline = points.map((point) => `${point.x},${point.y}`).join(' ')

  return (
    <figure className={`trend-chart trend-chart--${series.id}`}>
      <figcaption className="trend-chart__header">
        <span className="trend-chart__label">
          {label} · {series.formatValue(latest, t)}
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
            <polyline points={polyline} vectorEffect="non-scaling-stroke" />
          </svg>
          {points.map((point, index) => (
            <span
              key={index}
              className="trend-chart__point"
              style={
                {
                  left: `${point.x}%`,
                  top: `${point.y}%`,
                  '--point-index': index,
                } as CSSProperties
              }
              aria-hidden="true"
            />
          ))}
        </div>
        <div className="trend-chart__axis" aria-hidden="true">
          {axisLabels.map((label) => (
            <span key={label}>{label}</span>
          ))}
        </div>
      </div>
    </figure>
  )
}
