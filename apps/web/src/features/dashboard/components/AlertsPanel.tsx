import type { Overview } from '../../../lib/api/endpoints'
import { eventDetail, eventTime, eventTitle, severityLabels } from '../../../lib/deviceData'
import { useT } from '../../../lib/i18n'
import { followLink } from '../../../lib/router'
import { formatDeviceTimeWithAgo } from '../../settings/device-connection/deviceConnectionStatus'

type AlertsPanelProps = { overview: Overview | null; now: number }

export function AlertsPanel({ overview, now }: AlertsPanelProps) {
  const t = useT()
  const events = overview?.recent_events ?? []
  const counts = overview?.last_24h.events
  const important = counts ? counts.warning + counts.critical : 0

  return (
    <section className="panel alerts" aria-labelledby="alerts-title">
      <header className="panel__header">
        <div>
          <h2 className="panel__title" id="alerts-title">
            {t('dashboard.alerts.title')}
          </h2>
          <p className="panel__subtitle">{t('dashboard.alerts.subtitle')}</p>
        </div>
        <span className="count-badge" aria-label={t('dashboard.alerts.count', { n: important })}>
          {String(important).padStart(2, '0')}
        </span>
      </header>

      {overview && events.length === 0 ? (
        <p className="panel__subtitle alerts__empty">{t('dashboard.alerts.empty')}</p>
      ) : (
        <ul className="event-list">
          {events.map((event) => (
            <li key={event.id} className="event-row">
              <span className={`event-row__icon event-row__icon--${event.severity}`} aria-hidden="true">
                {event.severity === 'info' ? 'i' : '!'}
              </span>
              <div>
                <h3 className="event-row__title">
                  <span className="visually-hidden">{t(severityLabels[event.severity])}: </span>
                  {eventTitle(event.code, t)}
                </h3>
                <p className="event-row__source">{eventDetail(event, t)}</p>
                <p className="event-row__time">
                  <time dateTime={eventTime(event)}>{formatDeviceTimeWithAgo(eventTime(event), now, t)}</time>
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <a className="panel__link" href="/alerts-events" onClick={(event) => followLink(event, '/alerts-events')}>
        {t('dashboard.alerts.viewAll')} <span aria-hidden="true">→</span>
      </a>
    </section>
  )
}
