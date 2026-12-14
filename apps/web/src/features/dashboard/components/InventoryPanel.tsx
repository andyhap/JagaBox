import { CardHeader } from '../../../components/layout/CardHeader'
import { ChipIcon } from '../../../components/ui/icons'
import { DeviceIcon } from '../../../components/ui/DeviceIcon'
import type { DeviceIconId } from '../../../components/ui/DeviceIcon'
import type { Overview } from '../../../lib/api/endpoints'
import { controllerOf } from '../../../lib/deviceData'
import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'
import { deviceStatusLabels } from '../../settings/device-connection/deviceConnectionStatus'

type Item = { id: DeviceIconId; name: MessageKey; description: MessageKey; status: string }

type InventoryPanelProps = { overview: Overview | null }

// What the device reports for each component. Only the reed switch, SHT31, and the software lock
// come in telemetry; RFID and the MPU6050 report through events; the rest is not reported.
export function InventoryPanel({ overview }: InventoryPanelProps) {
  const t = useT()
  const telemetry = overview?.telemetry ?? null
  const controller = overview ? controllerOf(overview.components) : undefined
  const noData = t('state.noData')
  const sht31 = !telemetry
    ? noData
    : telemetry.temperature_c === null || telemetry.humidity_pct === null
      ? t('metric.noValid')
      : t('dashboard.inventory.reporting')

  const items: Item[] = [
    {
      id: 'esp32',
      name: 'component.esp32Controller',
      description: 'monitoring.health.esp32Detail',
      status: t(deviceStatusLabels[controller?.status ?? 'not_connected'].label),
    },
    {
      id: 'rfid',
      name: 'component.rfidReader',
      description: 'component.accessMethod',
      status: t('dashboard.inventory.viaEvents'),
    },
    {
      id: 'reed',
      name: 'component.reedSwitch',
      description: 'component.doorState',
      status: telemetry ? t(telemetry.door === 'open' ? 'metric.open' : 'metric.closed') : noData,
    },
    {
      id: 'mpu6050',
      name: 'component.mpu6050',
      description: 'component.motion',
      status: t('dashboard.inventory.alarmOnly'),
    },
    { id: 'sht31', name: 'component.sht31', description: 'component.tempHumidity', status: sht31 },
    {
      id: 'lock',
      name: 'component.lockBuzzer',
      description: 'component.lockAlarm',
      status: telemetry ? t(telemetry.lock === 'locked' ? 'metric.locked' : 'metric.unlocked') : noData,
    },
  ]

  return (
    <section className="panel inventory" aria-labelledby="inventory-title">
      <CardHeader
        id="inventory-title"
        Icon={ChipIcon}
        title={t('dashboard.inventory.title')}
        subtitle={t('dashboard.inventory.subtitle')}
      />

      <ul className="inventory-grid">
        {items.map((item) => (
          <li key={item.id} className="card-row inventory-item">
            <span className="inventory-item__tile" aria-hidden="true">
              <DeviceIcon device={item.id} className="inventory-item__glyph" />
            </span>
            <div>
              <h3 className="inventory-item__name">{t(item.name)}</h3>
              <p className="inventory-item__description">{t(item.description)}</p>
              <p className="inventory-item__status">{item.status}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
