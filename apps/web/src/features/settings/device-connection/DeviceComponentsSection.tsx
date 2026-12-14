import { ChipIcon, LayersIcon, PulseIcon, WifiIcon } from '../../../components/ui/icons'
import type { DeviceConnection } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import {
  componentDescriptions,
  componentKinds,
  componentNames,
  componentView,
  deviceStatusLabels,
} from './deviceConnectionStatus'
import { CardHeader } from '../../../components/layout/CardHeader'
import { StatusBadge } from './SectionParts'

type DeviceComponentsSectionProps = {
  connection: DeviceConnection
  now: number
}

// Connection status only; the Device Key state belongs to Device Provisioning (handoff section 6.2).
export function DeviceComponentsSection({ connection, now }: DeviceComponentsSectionProps) {
  const t = useT()
  return (
    <section className="panel dc-section" aria-labelledby="dc-components-title">
      <CardHeader
        id="dc-components-title"
        Icon={ChipIcon}
        title={t('dc.components.title')}
        subtitle={t('dc.components.subtitle')}
      />

      <div className="dc-components">
        {componentKinds.map((kind) => {
          const view = componentView(connection, kind, now, t)
          const name = componentNames[kind]
          const titleId = `dc-component-${kind}`
          return (
            <article key={kind} className="card-row dc-component" aria-labelledby={titleId}>
              <h3 className="dc-component__name" id={titleId}>
                {name}
              </h3>
              <p className="dc-component__description">{t(componentDescriptions[kind])}</p>
              <dl className="dc-component__metrics">
                <div className="dc-metric">
                  <dt className="dc-metric__label">
                    <PulseIcon className="dc-metric__icon" />
                    {t('dc.components.heartbeat')}
                  </dt>
                  <dd className="dc-metric__value">{view.heartbeat}</dd>
                </div>
                <div className="dc-metric">
                  <dt className="dc-metric__label">
                    <LayersIcon className="dc-metric__icon" />
                    {t('dc.components.firmware')}
                  </dt>
                  <dd className="dc-metric__value">{view.firmware}</dd>
                </div>
                <div className="dc-metric">
                  <dt className="dc-metric__label">
                    <WifiIcon className="dc-metric__icon" />
                    {t('dc.components.rssi')}
                  </dt>
                  <dd className="dc-metric__value">{view.rssi}</dd>
                </div>
                <div className="dc-metric">
                  <dt className="dc-metric__label">{t('dc.components.status')}</dt>
                  <dd className="dc-metric__value">
                    <StatusBadge {...deviceStatusLabels[view.status]} />
                  </dd>
                </div>
              </dl>
            </article>
          )
        })}
      </div>
    </section>
  )
}
