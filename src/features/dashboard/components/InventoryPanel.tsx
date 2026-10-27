import type { DemoInventoryItem } from '../demoData'

type InventoryPanelProps = {
  items: DemoInventoryItem[]
}

export function InventoryPanel({ items }: InventoryPanelProps) {
  return (
    <section className="panel inventory" aria-labelledby="inventory-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title panel__title--large" id="inventory-title">
            Sensor &amp; actuator inventory
          </h2>
          <p className="panel__subtitle">
            Example component status; replace with backend telemetry when integrated.
          </p>
        </div>
      </header>

      <ul className="inventory-grid">
        {items.map((item) => (
          <li key={item.id} className="inventory-item">
            <span className="inventory-item__tile" aria-hidden="true">
              {item.initial}
            </span>
            <div>
              <h3 className="inventory-item__name">{item.name}</h3>
              <p className="inventory-item__description">{item.description}</p>
              <p className="inventory-item__status">{item.status}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
