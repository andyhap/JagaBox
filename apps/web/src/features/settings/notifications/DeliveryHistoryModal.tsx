import { useEffect, useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { errorMessage } from '../../../lib/api/client'
import { fetchDeliveries } from '../../../lib/api/endpoints'
import type { NotificationDelivery } from '../../../lib/api/endpoints'
import { formatWibDateTime } from '../../../lib/formatTime'
import { categoryText, deliveryStatusLabels, failureReason } from './notificationLabels'

const PAGE_SIZE = 20

// Read-only, so the Master and a Member see the same list. The full-history screen has no
// Figma frame, so it reuses the modal (project owner, 7 Nov 2026).
export function DeliveryHistoryModal({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<NotificationDelivery[] | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loadError, setLoadError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  // The page to load; a new object, even with the same cursor, loads it again.
  const [request, setRequest] = useState<{ cursor?: string }>({})

  useEffect(() => {
    let isCurrent = true
    const { cursor } = request
    fetchDeliveries({ limit: PAGE_SIZE, cursor })
      .then((page) => {
        if (!isCurrent) return
        setEntries((current) => (cursor && current ? [...current, ...page.deliveries] : page.deliveries))
        setNextCursor(page.next_cursor)
      })
      .catch((error: unknown) => {
        if (isCurrent) setLoadError(errorMessage(error))
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })
    return () => {
      isCurrent = false
    }
  }, [request])

  function load(next: { cursor?: string }) {
    setIsLoading(true)
    setLoadError('')
    setRequest(next)
  }

  return (
    <Modal
      title="Delivery history"
      description="Every Telegram message from the last 90 days, newest first. Times are in WIB."
      onClose={onClose}
      className="history-modal"
    >
      <div className="history-modal__body" aria-busy={isLoading}>
        {!entries && !loadError && (
          <p className="delivery-card__state" role="status">
            Loading…
          </p>
        )}

        {entries?.length === 0 && <p className="delivery-card__state">No notifications sent yet.</p>}

        {entries && entries.length > 0 && (
          <table className="delivery-table history-table">
            <caption className="visually-hidden">Telegram deliveries, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Event</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const reason = entry.status === 'pending' ? undefined : failureReason(entry.error_code)
                return (
                  <tr key={entry.id}>
                    <td className="history-table__time">
                      <time dateTime={entry.sent_at}>{formatWibDateTime(entry.sent_at, '\n')}</time>
                    </td>
                    <td>
                      <span className="delivery-table__event">{categoryText(entry.category).label}</span>
                      {reason && <span className="history-table__reason">{reason}</span>}
                    </td>
                    <td>
                      <span className={`delivery-status delivery-status--${entry.status}`}>
                        {deliveryStatusLabels[entry.status]}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {loadError && (
          <p className="delivery-card__state delivery-card__state--error" role="alert">
            Couldn't load delivery history. {loadError}
          </p>
        )}
      </div>

      <div className="modal__actions">
        {(nextCursor || loadError) && (
          <button
            type="button"
            className="button button--soft"
            // After an error, the same page is asked for again.
            onClick={() => load(loadError ? { ...request } : { cursor: nextCursor ?? undefined })}
            disabled={isLoading}
          >
            {isLoading ? 'Loading…' : loadError ? 'Try again' : 'Load more'}
          </button>
        )}
        <button type="button" className="button button--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
