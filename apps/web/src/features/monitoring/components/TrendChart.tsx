import type { CSSProperties } from 'react'
import type { TrendSeries } from '../demoData'

type TrendChartProps = {
  series: TrendSeries
}

const axisLabels = ['00:00', '12:00', '24:00']

export function TrendChart({ series }: TrendChartProps) {
  const { values, band } = series
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const latest = values[values.length - 1]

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
          {series.label} · {series.formatValue(latest)}
        </span>
        <span className="trend-chart__range">
          {series.formatRange(min)} — {series.formatRange(max)}
        </span>
      </figcaption>

      <div
        className="trend-chart__box"
        role="img"
        aria-label={`Illustrative ${series.label.toLowerCase()} trend over 24 hours, from ${series.formatRange(min)} to ${series.formatRange(max)}. Sample data, not device readings.`}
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
