import { formatNumber } from '../../../lib/formatNumber'
import { formatWibShortDateTime } from '../../../lib/formatTime'
import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'
import type { DemoReading, ReadingState } from '../demoData'

const stateLabel: Record<ReadingState, MessageKey> = {
  normal: 'state.normal',
  unknown: 'state.unknown',
}

type SensorReadingsPanelProps = {
  readings: DemoReading[]
}

export function SensorReadingsPanel({ readings }: SensorReadingsPanelProps) {
  const t = useT()
  return (
    <section className="panel readings" aria-labelledby="readings-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="readings-title">
            {t('monitoring.readings.title')}
          </h2>
          <p className="panel__subtitle">{t('monitoring.readings.subtitle')}</p>
        </div>
      </header>

      {/* Rows are styled as cards with CSS grid, so table roles are set explicitly. */}
      <table className="readings-table" role="table">
        <caption className="visually-hidden">{t('monitoring.readings.caption')}</caption>
        <thead role="rowgroup">
          <tr className="readings-table__head" role="row">
            <th role="columnheader" scope="col">
              {t('monitoring.readings.sensor')}
            </th>
            <th role="columnheader" scope="col">
              {t('monitoring.readings.latest')}
            </th>
            <th role="columnheader" scope="col">
              {t('monitoring.readings.state')}
            </th>
            <th role="columnheader" scope="col">
              {t('monitoring.readings.updated')}
            </th>
          </tr>
        </thead>
        <tbody className="readings-table__body" role="rowgroup">
          {readings.map((reading) => (
            <tr key={reading.id} className="readings-row" role="row">
              <td className="readings-row__sensor" role="cell">
                <span className={`state-dot state-dot--${reading.state}`} aria-hidden="true" />
                <span>
                  <span className="readings-row__name">{t(reading.sensor)}</span>
                  <span className="readings-row__detail">{t(reading.detail)}</span>
                </span>
              </td>
              <td className="readings-row__value" role="cell">
                <span className="readings-row__number">
                  {typeof reading.value === 'number'
                    ? formatNumber(reading.value, reading.digits ?? 0, t)
                    : t(reading.value)}
                </span>
                {reading.unit && <span className="readings-row__unit">{reading.unit}</span>}
              </td>
              <td role="cell">
                <span className={`state-badge state-badge--${reading.state}`}>
                  <span className={`state-dot state-dot--${reading.state}`} aria-hidden="true" />
                  {t(stateLabel[reading.state])}
                </span>
              </td>
              <td className="readings-row__updated" role="cell">
                <time dateTime={reading.updatedAt}>{formatWibShortDateTime(reading.updatedAt, t.language)}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
