import { useT } from '../../../lib/i18n'
import type { TrendSeries } from '../demoData'
import { TrendChart } from './TrendChart'

type SensorTrendsPanelProps = {
  series: TrendSeries[]
}

export function SensorTrendsPanel({ series }: SensorTrendsPanelProps) {
  const t = useT()
  return (
    <section className="panel trends" aria-labelledby="trends-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="trends-title">
            {t('monitoring.trends.title')}
          </h2>
          <p className="panel__subtitle">{t('monitoring.trends.subtitle')}</p>
        </div>
        <ul className="trends__legend" aria-label={t('monitoring.trends.legend')}>
          {series.map((item) => (
            <li key={item.id} className={`legend-pill legend-pill--${item.id}`}>
              <span className="legend-pill__dot" aria-hidden="true" />
              {t(item.label)}
            </li>
          ))}
        </ul>
      </header>

      <div className="trends__charts">
        {series.map((item) => (
          <TrendChart key={item.id} series={item} />
        ))}
      </div>
    </section>
  )
}
