import { demoMetrics } from '../../lib/demoMetrics'
import { useT } from '../../lib/i18n'
import { MetricCard } from './MetricCard'

export function MetricGrid() {
  const t = useT()
  return (
    <section className="metric-grid" aria-label={t('metric.gridLabel')}>
      {demoMetrics.map((metric) => (
        <MetricCard key={metric.id} metric={metric} />
      ))}
    </section>
  )
}
