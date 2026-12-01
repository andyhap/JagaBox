import type { DemoMetric } from '../../lib/demoMetrics'
import { formatNumber } from '../../lib/formatNumber'
import { useT } from '../../lib/i18n'

type MetricCardProps = {
  metric: DemoMetric
}

export function MetricCard({ metric }: MetricCardProps) {
  const t = useT()
  const value = typeof metric.value === 'number' ? formatNumber(metric.value, metric.digits ?? 0, t) : t(metric.value)
  return (
    <article className="metric-card">
      <h2 className="metric-card__label">{t(metric.label)}</h2>
      <p className="metric-card__value">
        {value}
        {metric.unit && <span className="metric-card__unit">{metric.unit}</span>}
      </p>
      <p className="metric-card__caption">{t(metric.caption)}</p>
    </article>
  )
}
