import type { DemoEvent, DemoEventTone } from '../demoData'

const toneLabel: Record<DemoEventTone, string> = {
  critical: 'Critical (illustrative)',
  warning: 'Warning (illustrative)',
  info: 'Info (illustrative)',
}

type AlertsPanelProps = {
  events: DemoEvent[]
}

export function AlertsPanel({ events }: AlertsPanelProps) {
  return (
    <section className="panel alerts" aria-labelledby="alerts-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="alerts-title">
            Alerts &amp; events
          </h2>
          <p className="panel__subtitle">Latest illustrative events</p>
        </div>
        <span className="count-badge" aria-label={`${events.length} illustrative events`}>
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
                <span className="visually-hidden">{toneLabel[event.tone]}: </span>
                {event.title}
              </h3>
              <p className="event-row__source">{event.source}</p>
              <p className="event-row__time">{event.time}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
