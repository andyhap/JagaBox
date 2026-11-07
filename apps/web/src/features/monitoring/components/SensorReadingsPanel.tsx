import { formatWibShortDateTime } from '../../../lib/formatTime'
import type { DemoReading, ReadingState } from '../demoData'

const stateLabel: Record<ReadingState, string> = {
  normal: 'Normal',
  unknown: 'Unknown',
}

type SensorReadingsPanelProps = {
  readings: DemoReading[]
}

export function SensorReadingsPanel({ readings }: SensorReadingsPanelProps) {
  return (
    <section className="panel readings" aria-labelledby="readings-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="readings-title">
            Sensor readings
          </h2>
          <p className="panel__subtitle">Latest values reported by each sensor · sample data</p>
        </div>
      </header>

      {/* Rows are styled as cards with CSS grid, so table roles are set explicitly. */}
      <table className="readings-table" role="table">
        <caption className="visually-hidden">Sample sensor readings, not live device data</caption>
        <thead role="rowgroup">
          <tr className="readings-table__head" role="row">
            <th role="columnheader" scope="col">Sensor</th>
            <th role="columnheader" scope="col">Latest value</th>
            <th role="columnheader" scope="col">State</th>
            <th role="columnheader" scope="col">Updated</th>
          </tr>
        </thead>
        <tbody className="readings-table__body" role="rowgroup">
          {readings.map((reading) => (
            <tr key={reading.id} className="readings-row" role="row">
              <td className="readings-row__sensor" role="cell">
                <span className={`state-dot state-dot--${reading.state}`} aria-hidden="true" />
                <span>
                  <span className="readings-row__name">{reading.sensor}</span>
                  <span className="readings-row__detail">{reading.detail}</span>
                </span>
              </td>
              <td className="readings-row__value" role="cell">
                <span className="readings-row__number">{reading.value}</span>
                {reading.unit && <span className="readings-row__unit">{reading.unit}</span>}
              </td>
              <td role="cell">
                <span className={`state-badge state-badge--${reading.state}`}>
                  <span className={`state-dot state-dot--${reading.state}`} aria-hidden="true" />
                  {stateLabel[reading.state]}
                </span>
              </td>
              <td className="readings-row__updated" role="cell">
                <time dateTime={reading.updatedAt}>{formatWibShortDateTime(reading.updatedAt)}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
