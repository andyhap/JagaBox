import { CardHeader } from '../../../components/layout/CardHeader'
import { LayersIcon } from '../../../components/ui/icons'
import type { Telemetry } from '../../../lib/api/endpoints'
import { formatNumber } from '../../../lib/formatNumber'
import { formatWibShortDateTime } from '../../../lib/formatTime'
import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'

type ReadingState = 'fresh' | 'stale' | 'unknown'

const stateLabel: Record<ReadingState, MessageKey> = {
  fresh: 'state.normal',
  stale: 'state.stale',
  unknown: 'state.noData',
}

type Row = { id: string; sensor: MessageKey; detail: MessageKey; value: string | null; unit?: string }

type SensorReadingsPanelProps = {
  telemetry: Telemetry | null
  /** True when the board is Offline or the reading is Stale: values are the last ones received. */
  old: boolean
}

// The latest telemetry row. The lock row replaces the MPU6050 row (JB-009 decisions): shocks
// arrive only as alarm events.
export function SensorReadingsPanel({ telemetry, old }: SensorReadingsPanelProps) {
  const t = useT()
  const sht = (value: number | null | undefined, digits: number) =>
    value === null || value === undefined ? null : formatNumber(value, digits, t)
  const rows: Row[] = [
    {
      id: 'temperature',
      sensor: 'monitoring.readings.sht31Temperature',
      detail: 'monitoring.readings.ambient',
      value: sht(telemetry?.temperature_c, 1),
      unit: '°C',
    },
    {
      id: 'humidity',
      sensor: 'monitoring.readings.sht31Humidity',
      detail: 'monitoring.readings.relativeHumidity',
      value: sht(telemetry?.humidity_pct, 0),
      unit: '%',
    },
    {
      id: 'door',
      sensor: 'component.reedSwitch',
      detail: 'monitoring.readings.doorOpenClosed',
      value: telemetry ? t(telemetry.door === 'open' ? 'metric.open' : 'metric.closed') : null,
    },
    {
      id: 'lock',
      sensor: 'monitoring.readings.lock',
      detail: 'monitoring.readings.lockDetail',
      value: telemetry ? t(telemetry.lock === 'locked' ? 'metric.locked' : 'metric.unlocked') : null,
    },
  ]

  return (
    <section className="panel readings" aria-labelledby="readings-title">
      <CardHeader
        id="readings-title"
        Icon={LayersIcon}
        title={t('monitoring.readings.title')}
        subtitle={t('monitoring.readings.subtitle')}
      />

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
          {rows.map((row) => {
            const state: ReadingState = !telemetry || row.value === null ? 'unknown' : old ? 'stale' : 'fresh'
            return (
              <tr key={row.id} className="card-row readings-row" role="row">
                <td className="readings-row__sensor" role="cell">
                  <span className={`state-dot state-dot--${state}`} aria-hidden="true" />
                  <span>
                    <span className="readings-row__name">{t(row.sensor)}</span>
                    <span className="readings-row__detail">{t(row.detail)}</span>
                  </span>
                </td>
                <td className="readings-row__value" role="cell">
                  <span className="readings-row__number">{row.value ?? '—'}</span>
                  {row.value !== null && row.unit && <span className="readings-row__unit">{row.unit}</span>}
                </td>
                <td role="cell">
                  <span className={`state-badge state-badge--${state}`}>
                    <span className={`state-dot state-dot--${state}`} aria-hidden="true" />
                    {t(stateLabel[state])}
                  </span>
                </td>
                <td className="readings-row__updated" role="cell">
                  {telemetry ? (
                    <time dateTime={telemetry.received_at}>
                      {formatWibShortDateTime(telemetry.received_at, t.language)}
                    </time>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
