import { demoMetrics } from '../../lib/demoMetrics'
import { MetricCard } from './MetricCard'

export function MetricGrid() {
  return (
    <section className="metric-grid" aria-label="Key readings (demo values)">
      {demoMetrics.map((metric) => (
        <MetricCard key={metric.id} metric={metric} />
      ))}
    </section>
  )
}
