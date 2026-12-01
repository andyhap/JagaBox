import { useT } from '../../../lib/i18n'
import type { DemoActuator } from '../demoData'

type ActuatorStatusPanelProps = {
  actuators: DemoActuator[]
}

export function ActuatorStatusPanel({ actuators }: ActuatorStatusPanelProps) {
  const t = useT()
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
            <span className="actuator-row__status">
              <span className="visually-hidden">{t('monitoring.actuators.sampleStatus')}</span>
              {t(actuator.status)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
