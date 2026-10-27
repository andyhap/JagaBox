import type { DemoDeviceHealth } from '../demoData'

type DeviceHealthPanelProps = {
  devices: DemoDeviceHealth[]
}

export function DeviceHealthPanel({ devices }: DeviceHealthPanelProps) {
  return (
    <section className="panel health" aria-labelledby="health-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="health-title">
            Device health
          </h2>
          <p className="panel__subtitle">Connection state and freshness</p>
        </div>
      </header>

      <ul className="health__list">
        {devices.map((device) => (
          <li key={device.id} className="health-row">
            <span className="health-row__dot" aria-hidden="true" />
            <div className="health-row__text">
              <h3 className="health-row__name">{device.name}</h3>
              <p className="health-row__detail">{device.detail}</p>
              <p className="health-row__seen">
                Last seen: <span aria-hidden="true">—</span>
                <span className="visually-hidden">no heartbeat received</span>
              </p>
            </div>
            <span className="soft-badge">Unknown</span>
          </li>
        ))}
      </ul>

      <div className="health__notice">
        <p className="health__notice-title">Live connectivity unavailable</p>
        <p className="health__notice-text">Status stays Unknown until a valid heartbeat is received.</p>
      </div>
    </section>
  )
}
