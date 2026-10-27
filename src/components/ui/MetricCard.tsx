import type { DemoMetric } from '../../lib/demoMetrics'

type MetricCardProps = {
  metric: DemoMetric
}

export function MetricCard({ metric }: MetricCardProps) {
  return (
    <article className="metric-card">
      <h2 className="metric-card__label">{metric.label}</h2>
      <p className="metric-card__value">
        {metric.value}
        {metric.unit && <span className="metric-card__unit">{metric.unit}</span>}
      </p>
      <p className="metric-card__caption">{metric.caption}</p>
    </article>
  )
}
