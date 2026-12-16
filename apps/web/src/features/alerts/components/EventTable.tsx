import type { CSSProperties } from 'react'
import type { DeviceEventItem } from '../../../lib/api/endpoints'
import { eventDetail, eventRef, eventTime, eventTitle, evidenceRef, severityLabels, sourceLabels } from '../../../lib/deviceData'
import { formatWibDateTime } from '../../../lib/formatTime'
import { useT } from '../../../lib/i18n'
import { followLink } from '../../../lib/router'

type EventTableProps = {
  /** Null until the first answer arrives. */
  events: DeviceEventItem[] | null
  /** The first load failed, so there is nothing to show yet. */
  failed: boolean
  /** These rows belong to the previous page or filters while the next answer loads. */
  isStale: boolean
  now: number
  // Changing this remounts the rows so their entrance animation replays.
  viewKey: string
  onClearFilters: () => void
}

export function EventTable({ events, failed, isStale, viewKey, onClearFilters }: EventTableProps) {
  const t = useT()
  return (
    // Rows are styled as cards with CSS grid, so table roles are set explicitly.
    <table
      className={`events-table${isStale ? ' is-stale' : ''}`}
      role="table"
      aria-busy={(events === null && !failed) || isStale}
    >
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
        {events === null ? (
          <tr className="events-empty" role="row">
            <td role="cell" colSpan={5}>
              <p className="events-empty__text">{t(failed ? 'live.loadFailed' : 'common.loading')}</p>
            </td>
          </tr>
        ) : events.length === 0 ? (
          <tr className="events-empty" role="row">
            <td role="cell" colSpan={5}>
              <p className="events-empty__title">{t('events.emptyTitle')}</p>
              <p className="events-empty__text">{t('events.emptyText')}</p>
              <button type="button" className="button button--secondary" onClick={onClearFilters}>
                {t('filters.clear')}
              </button>
            </td>
          </tr>
        ) : (
          events.map((event, index) => {
            const photo = event.evidence[0]
            const photoPath = photo ? `/camera-evidence?ref=${photo.ref}` : ''
            return (
              <tr key={event.id} className="events-row" role="row" style={{ '--row-index': index } as CSSProperties}>
                <td className="events-row__event" role="cell">
                  <span className={`event-icon event-icon--${event.severity}`} aria-hidden="true">
                    {event.severity === 'info' ? 'i' : '!'}
                  </span>
                  <span>
                    <span className="events-row__title">{eventTitle(event.code, t)}</span>
                    <span className="events-row__description">
                      {eventDetail(event, t)} ·{' '}
                      <span className="events-row__ref">{t('events.reference', { ref: eventRef(event.ref) })}</span>
                    </span>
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
                  <time dateTime={eventTime(event)}>{formatWibDateTime(eventTime(event), ' · ', t.language)}</time>
                </td>
                <td className="events-row__evidence" role="cell">
                  {photo ? (
                    <a
                      className="evidence-ref evidence-ref--link"
                      href={photoPath}
                      onClick={(click) => followLink(click, photoPath)}
                      title={evidenceRef(photo.ref)}
                    >
                      {event.evidence.length > 1
                        ? t('events.viewPhotoCount', { n: event.evidence.length })
                        : t('events.viewPhoto')}{' '}
                      <span aria-hidden="true">↗</span>
                    </a>
                  ) : (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="visually-hidden">{t('events.noEvidence')}</span>
                    </>
                  )}
                </td>
              </tr>
            )
          })
        )}
      </tbody>
    </table>
  )
}
