import { CardHeader } from '../../../components/layout/CardHeader'
import { DeviceIcon } from '../../../components/ui/DeviceIcon'
import type { DeviceIconId } from '../../../components/ui/DeviceIcon'
import { SlidersIcon } from '../../../components/ui/icons'
import type { Telemetry } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'

type Actuator = { id: DeviceIconId; name: MessageKey; detail: MessageKey; status: string }

type ActuatorStatusPanelProps = { telemetry: Telemetry | null }

// Only the software lock state is reported (telemetry); the buzzer, LED, and display are not.
export function ActuatorStatusPanel({ telemetry }: ActuatorStatusPanelProps) {
  const t = useT()
  const notReported = t('dashboard.inventory.notReported')
  const actuators: Actuator[] = [
    {
      id: 'lock',
      name: 'component.solenoidLock',
      detail: 'monitoring.actuators.lockDetail',
      status: telemetry ? t(telemetry.lock === 'locked' ? 'metric.locked' : 'metric.unlocked') : t('state.noData'),
    },
    { id: 'buzzer', name: 'component.buzzer', detail: 'monitoring.actuators.buzzerDetail', status: notReported },
    { id: 'led', name: 'component.ledRgb', detail: 'monitoring.actuators.ledDetail', status: notReported },
    { id: 'tft', name: 'component.tftDisplay', detail: 'monitoring.actuators.tftDetail', status: notReported },
  ]

  return (
    <section className="panel actuators" aria-labelledby="actuators-title">
      <CardHeader
        id="actuators-title"
        Icon={SlidersIcon}
        title={t('monitoring.actuators.title')}
        subtitle={t('monitoring.actuators.subtitle')}
      />

      <ul className="actuators__list">
        {actuators.map((actuator) => (
          <li key={actuator.id} className="card-row actuator-row">
            <span className="actuator-row__tile" aria-hidden="true">
              <DeviceIcon device={actuator.id} className="actuator-row__glyph" />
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
