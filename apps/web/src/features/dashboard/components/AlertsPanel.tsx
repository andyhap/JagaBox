import { useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'
import type { DemoEvent, DemoEventTone } from '../demoData'

const toneLabel: Record<DemoEventTone, MessageKey> = {
  critical: 'dashboard.tone.critical',
  warning: 'dashboard.tone.warning',
  info: 'dashboard.tone.info',
}

type AlertsPanelProps = {
  events: DemoEvent[]
}

export function AlertsPanel({ events }: AlertsPanelProps) {
  const t = useT()
  return (
    <section className="panel alerts" aria-labelledby="alerts-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="alerts-title">
            {t('dashboard.alerts.title')}
          </h2>
          <p className="panel__subtitle">{t('dashboard.alerts.subtitle')}</p>
        </div>
        <span className="count-badge" aria-label={t('dashboard.alerts.count', { n: events.length })}>
          {String(events.length).padStart(2, '0')}
        </span>
      </header>

      <ul className="event-list">
        {events.map((event) => (
          <li key={event.id} className="event-row">
            <span className={`event-row__icon event-row__icon--${event.tone}`} aria-hidden="true">
              !
            </span>
            <div>
              <h3 className="event-row__title">
                <span className="visually-hidden">{t(toneLabel[event.tone])}: </span>
                {t(event.title)}
              </h3>
              <p className="event-row__source">{t(event.source)}</p>
              <p className="event-row__time">{t(event.time)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
