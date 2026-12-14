import { CardHeader } from '../../../components/layout/CardHeader'
import { CubeIcon } from '../../../components/ui/icons'
import { useT } from '../../../lib/i18n'

type MarkerProps = {
  label: string
  area: string
  connector?: boolean
}

function SensorMarker({ label, area, connector = false }: MarkerProps) {
  return (
    <li className={`map-marker map-marker--${area}`}>
      <span className="map-marker__pill">
        <span className="map-marker__dot" aria-hidden="true" />
        {label}
      </span>
      {connector && <span className="map-marker__line" aria-hidden="true" />}
    </li>
  )
}

export function DeviceMapPanel() {
  const t = useT()
  return (
    <section className="panel device-map" aria-labelledby="device-map-title">
      <CardHeader
        id="device-map-title"
        Icon={CubeIcon}
        title={t('dashboard.map.title')}
        subtitle={t('dashboard.map.subtitle')}
        aside={
          <span className="tag">{t('dashboard.map.tag')}</span>
        }
      />

      <figure className="device-map__figure">
        <figcaption className="visually-hidden">{t('dashboard.map.diagram')}</figcaption>
        <ul className="device-map__canvas">
          <SensorMarker label="ESP32-CAM" area="cam" />
          <SensorMarker label="RFID" area="rfid" connector />
          <SensorMarker label={t('component.reedSwitch')} area="reed" connector />
          <SensorMarker label="SHT31" area="sht" />
          <SensorMarker label="MPU6050" area="mpu" />
          <li className="safe" aria-hidden="true">
            <div className="safe__body">
              <div className="safe__door">
                <span className="safe__keypad">
                  {Array.from({ length: 6 }, (_, index) => (
                    <span key={index} className="safe__key" />
                  ))}
                </span>
                <span className="safe__handle" />
                <span className="safe__label">SmartSafe</span>
                <span className="safe__caption">{t('dashboard.map.caption')}</span>
              </div>
            </div>
          </li>
        </ul>
      </figure>
    </section>
  )
}
