import { CardHeader } from '../../../components/layout/CardHeader'
import { WifiIcon } from '../../../components/ui/icons'
import type { DeviceComponent, Overview } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'
import {
  componentKinds,
  deviceStatusLabels,
  formatDeviceTimeWithAgo,
} from '../../settings/device-connection/deviceConnectionStatus'

const names: Record<DeviceComponent['kind'], MessageKey> = {
  esp32: 'component.esp32Controller',
  esp32_cam: 'component.esp32Cam',
}
const details: Record<DeviceComponent['kind'], MessageKey> = {
  esp32: 'monitoring.health.esp32Detail',
  esp32_cam: 'monitoring.health.camDetail',
}
const dotTone = { online: 'online', offline: 'offline', not_connected: 'neutral' } as const

type DeviceHealthPanelProps = { overview: Overview | null; now: number }

export function DeviceHealthPanel({ overview, now }: DeviceHealthPanelProps) {
  const t = useT()
  return (
    <section className="panel health" aria-labelledby="health-title">
      <CardHeader
        id="health-title"
        Icon={WifiIcon}
        title={t('monitoring.health.title')}
        subtitle={t('monitoring.health.subtitle')}
      />

      <ul className="health__list">
        {componentKinds.map((kind) => {
          const component = overview?.components.find((item) => item.kind === kind)
          const status = component?.status ?? 'not_connected'
          return (
            <li key={kind} className="card-row health-row">
              <span className={`health-row__dot state-dot state-dot--${dotTone[status]}`} aria-hidden="true" />
              <div className="health-row__text">
                <h3 className="health-row__name">{t(names[kind])}</h3>
                <p className="health-row__detail">{t(details[kind])}</p>
                <p className="health-row__seen">
                  {t('monitoring.health.lastSeen')}{' '}
                  {component?.last_seen_at
                    ? formatDeviceTimeWithAgo(component.last_seen_at, now, t)
                    : t('monitoring.health.never')}
                </p>
              </div>
              <span className="soft-badge">{overview ? t(deviceStatusLabels[status].label) : t('state.unknown')}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
