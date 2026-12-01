import { useT } from '../../../lib/i18n'
import type { DemoDeviceHealth } from '../demoData'

type DeviceHealthPanelProps = {
  devices: DemoDeviceHealth[]
}

export function DeviceHealthPanel({ devices }: DeviceHealthPanelProps) {
  const t = useT()
  return (
    <section className="panel health" aria-labelledby="health-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="health-title">
            {t('monitoring.health.title')}
          </h2>
          <p className="panel__subtitle">{t('monitoring.health.subtitle')}</p>
        </div>
      </header>

      <ul className="health__list">
        {devices.map((device) => (
          <li key={device.id} className="health-row">
            <span className="health-row__dot" aria-hidden="true" />
            <div className="health-row__text">
              <h3 className="health-row__name">{t(device.name)}</h3>
              <p className="health-row__detail">{t(device.detail)}</p>
              <p className="health-row__seen">
                {t('monitoring.health.lastSeen')} <span aria-hidden="true">—</span>
                <span className="visually-hidden">{t('monitoring.health.noHeartbeat')}</span>
              </p>
            </div>
            <span className="soft-badge">{t('state.unknown')}</span>
          </li>
        ))}
      </ul>

      <div className="health__notice">
        <p className="health__notice-title">{t('monitoring.health.noticeTitle')}</p>
        <p className="health__notice-text">{t('monitoring.health.noticeText')}</p>
      </div>
    </section>
  )
}
