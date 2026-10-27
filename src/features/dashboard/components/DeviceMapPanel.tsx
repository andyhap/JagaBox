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
  return (
    <section className="panel device-map" aria-labelledby="device-map-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="device-map-title">
            SmartSafe device map
          </h2>
          <p className="panel__subtitle">Illustrative sensor placement · not a physical pinout</p>
        </div>
        <span className="tag">Device overview</span>
      </header>

      <figure className="device-map__figure">
        <figcaption className="visually-hidden">
          Conceptual diagram, not wiring: RFID and reed switch on the left of the safe, ESP32-CAM on
          top, SHT31 and MPU6050 on the right.
        </figcaption>
        <ul className="device-map__canvas">
          <SensorMarker label="ESP32-CAM" area="cam" />
          <SensorMarker label="RFID" area="rfid" connector />
          <SensorMarker label="Reed switch" area="reed" connector />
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
                <span className="safe__caption">ESP32 · Smart access</span>
              </div>
            </div>
          </li>
        </ul>
      </figure>
    </section>
  )
}
