import type { CSSProperties } from 'react'
import { CheckIcon } from '../../../components/ui/icons'
import { formatWibDateTime } from '../../../lib/formatTime'
import { useT } from '../../../lib/i18n'
import { severityLabels, sourceLabels } from '../demoData'
import type { DemoLogEvent, EventSeverity } from '../demoData'

function SeverityIcon({ severity }: { severity: EventSeverity }) {
  return (
    <span className={`event-icon event-icon--${severity}`} aria-hidden="true">
      {severity === 'success' ? <CheckIcon /> : severity === 'info' ? 'i' : '!'}
    </span>
  )
}

type EventTableProps = {
  events: DemoLogEvent[]
  // Changing this remounts the rows so their entrance animation replays.
  viewKey: string
  onClearFilters: () => void
}

export function EventTable({ events, viewKey, onClearFilters }: EventTableProps) {
  const t = useT()
  return (
    // Rows are styled as cards with CSS grid, so table roles are set explicitly.
    <table className="events-table" role="table">
      <caption className="visually-hidden">{t('events.caption')}</caption>
      <thead role="rowgroup">
        <tr className="events-table__head" role="row">
          <th role="columnheader" scope="col">
            {t('events.event')}
          </th>
          <th role="columnheader" scope="col">
            {t('events.source')}
          </th>
          <th role="columnheader" scope="col">
            {t('events.severity')}
          </th>
          <th role="columnheader" scope="col">
            {t('events.timestamp')}
          </th>
          <th role="columnheader" scope="col">
            {t('events.evidence')}
          </th>
        </tr>
      </thead>
      <tbody className="events-table__body" role="rowgroup" key={viewKey}>
        {events.length === 0 ? (
          <tr className="events-empty" role="row">
            <td role="cell" colSpan={5}>
              <p className="events-empty__title">{t('events.emptyTitle')}</p>
              <p className="events-empty__text">{t('events.emptyText')}</p>
              <button type="button" className="events-empty__action" onClick={onClearFilters}>
                {t('filters.clear')}
              </button>
            </td>
          </tr>
        ) : (
          events.map((event, index) => (
            <tr
              key={event.id}
              className="events-row"
              role="row"
              style={{ '--row-index': index } as CSSProperties}
            >
              <td className="events-row__event" role="cell">
                <SeverityIcon severity={event.severity} />
                <span>
                  <span className="events-row__title">{t(event.title)}</span>
                  <span className="events-row__description">{t(event.description)}</span>
                </span>
              </td>
              <td className="events-row__source" role="cell">
                {t(sourceLabels[event.source])}
              </td>
              <td role="cell">
                <span className={`severity-badge severity-badge--${event.severity}`}>
                  {t(severityLabels[event.severity])}
                </span>
              </td>
              <td className="events-row__time" role="cell">
                <time dateTime={event.occurredAt}>{formatWibDateTime(event.occurredAt, ' · ', t.language)}</time>
              </td>
              <td className="events-row__evidence" role="cell">
                {event.hasEvidence ? (
                  // No evidence viewer or API exists yet, so this is not a working link.
                  <span
                    className="evidence-ref"
                    aria-disabled="true"
                    title={t('events.viewPhotoTitle')}
                  >
                    {t('events.viewPhoto')} <span aria-hidden="true">↗</span>
                    <span className="visually-hidden">{t('events.viewPhotoHidden')}</span>
                  </span>
                ) : (
                  <>
                    <span aria-hidden="true">—</span>
                    <span className="visually-hidden">{t('events.noEvidence')}</span>
                  </>
                )}
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  )
}
