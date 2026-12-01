import { useT } from '../../../lib/i18n'
import type { DemoInventoryItem } from '../demoData'

type InventoryPanelProps = {
  items: DemoInventoryItem[]
}

export function InventoryPanel({ items }: InventoryPanelProps) {
  const t = useT()
  return (
    <section className="panel inventory" aria-labelledby="inventory-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title panel__title--large" id="inventory-title">
            {t('dashboard.inventory.title')}
          </h2>
          <p className="panel__subtitle">{t('dashboard.inventory.subtitle')}</p>
        </div>
      </header>

      <ul className="inventory-grid">
        {items.map((item) => (
          <li key={item.id} className="inventory-item">
            <span className="inventory-item__tile" aria-hidden="true">
              {item.initial}
            </span>
            <div>
              <h3 className="inventory-item__name">{t(item.name)}</h3>
              <p className="inventory-item__description">{t(item.description)}</p>
              <p className="inventory-item__status">{t(item.status)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
