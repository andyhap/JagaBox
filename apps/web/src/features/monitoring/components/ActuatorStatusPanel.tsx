import type { Telemetry } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'

type Actuator = { id: string; initial: string; name: MessageKey; detail: MessageKey; status: string }

type ActuatorStatusPanelProps = { telemetry: Telemetry | null }

// Only the software lock state is reported (telemetry); the buzzer, LED, and display are not.
export function ActuatorStatusPanel({ telemetry }: ActuatorStatusPanelProps) {
  const t = useT()
  const notReported = t('dashboard.inventory.notReported')
  const actuators: Actuator[] = [
    {
      id: 'solenoid',
      initial: 'L',
      name: 'component.solenoidLock',
      detail: 'monitoring.actuators.lockDetail',
      status: telemetry ? t(telemetry.lock === 'locked' ? 'metric.locked' : 'metric.unlocked') : t('state.noData'),
    },
    { id: 'buzzer', initial: 'B', name: 'component.buzzer', detail: 'monitoring.actuators.buzzerDetail', status: notReported },
    { id: 'led', initial: 'R', name: 'component.ledRgb', detail: 'monitoring.actuators.ledDetail', status: notReported },
    { id: 'tft', initial: 'T', name: 'component.tftDisplay', detail: 'monitoring.actuators.tftDetail', status: notReported },
  ]

  return (
    <section className="panel actuators" aria-labelledby="actuators-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="actuators-title">
            {t('monitoring.actuators.title')}
          </h2>
          <p className="panel__subtitle">{t('monitoring.actuators.subtitle')}</p>
        </div>
      </header>

      <ul className="actuators__list">
        {actuators.map((actuator) => (
          <li key={actuator.id} className="actuator-row">
            <span className="actuator-row__tile" aria-hidden="true">
              {actuator.initial}
            </span>
            <div className="actuator-row__text">
              <h3 className="actuator-row__name">{t(actuator.name)}</h3>
              <p className="actuator-row__detail">{t(actuator.detail)}</p>
            </div>
            <span className="actuator-row__status">{actuator.status}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
