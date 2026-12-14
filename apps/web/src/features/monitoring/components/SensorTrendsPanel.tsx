import { CardHeader } from '../../../components/layout/CardHeader'
import { PulseIcon } from '../../../components/ui/icons'
import type { TelemetryTrend } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { trendSeries } from '../trendSeries'
import { TrendChart } from './TrendChart'

type SensorTrendsPanelProps = { trend: TelemetryTrend | null }

export function SensorTrendsPanel({ trend }: SensorTrendsPanelProps) {
  const t = useT()
  const series = trend ? trendSeries(trend) : []
  return (
    <section className="panel trends" aria-labelledby="trends-title">
      <CardHeader
        id="trends-title"
        Icon={PulseIcon}
        title={t('monitoring.trends.title')}
        subtitle={trend && trend.points.length === 0 ? t('monitoring.trends.empty') : t('monitoring.trends.subtitle')}
        aside={
          <ul className="trends__legend" aria-label={t('monitoring.trends.legend')}>
            {(['temperature', 'humidity'] as const).map((id) => (
              <li key={id} className={`legend-pill legend-pill--${id}`}>
                <span className="legend-pill__dot" aria-hidden="true" />
                {t(id === 'temperature' ? 'metric.temperature' : 'metric.humidity')}
              </li>
            ))}
          </ul>
        }
      />

      <div className="trends__charts">
        {trend ? series.map((item) => <TrendChart key={item.id} series={item} />) : <p className="panel__state">{t('common.loading')}</p>}
      </div>
    </section>
  )
}
