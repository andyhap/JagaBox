import { useEffect, useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { errorMessage } from '../../../lib/api/client'
import { fetchDeliveries } from '../../../lib/api/endpoints'
import type { NotificationDelivery } from '../../../lib/api/endpoints'
import { formatWibDateTime } from '../../../lib/formatTime'
import { getT, useT } from '../../../lib/i18n'
import { categoryText, deliveryStatusLabel, failureReason } from './notificationLabels'

const PAGE_SIZE = 20

// Read-only, so the Master and a Member see the same list. The full-history screen has no
// Figma frame, so it reuses the modal (project owner, 7 Nov 2026).
export function DeliveryHistoryModal({ onClose }: { onClose: () => void }) {
  const t = useT()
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
        if (isCurrent) setLoadError(errorMessage(error, getT()))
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
      title={t('delivery.title')}
      description={t('delivery.modalText')}
      onClose={onClose}
      className="history-modal"
    >
      <div className="history-modal__body" aria-busy={isLoading}>
        {!entries && !loadError && (
          <p className="delivery-card__state" role="status">
            {t('common.loading')}
          </p>
        )}

        {entries?.length === 0 && <p className="delivery-card__state">{t('delivery.empty')}</p>}

        {entries && entries.length > 0 && (
          <table className="delivery-table history-table">
            <caption className="visually-hidden">{t('delivery.modalCaption')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('delivery.time')}</th>
                <th scope="col">{t('delivery.event')}</th>
                <th scope="col">{t('delivery.status')}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => {
                const reason = entry.status === 'pending' ? undefined : failureReason(entry.error_code, t)
                return (
                  <tr key={entry.id}>
                    <td className="history-table__time">
                      <time dateTime={entry.sent_at}>{formatWibDateTime(entry.sent_at, '\n', t.language)}</time>
                    </td>
                    <td>
                      <span className="delivery-table__event">{categoryText(entry.category, t).label}</span>
                      {reason && <span className="history-table__reason">{reason}</span>}
                    </td>
                    <td>
                      <span className={`delivery-status delivery-status--${entry.status}`}>
                        {deliveryStatusLabel(entry.status, t)}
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
            {t('delivery.loadFailed', { error: loadError })}
          </p>
        )}
      </div>

      <div className="modal__actions">
        {(nextCursor || loadError) && (
          <button
            type="button"
            className="button button--secondary"
            // After an error, the same page is asked for again.
            onClick={() => load(loadError ? { ...request } : { cursor: nextCursor ?? undefined })}
            disabled={isLoading}
          >
            {t(isLoading ? 'common.loading' : loadError ? 'common.tryAgain' : 'delivery.loadMore')}
          </button>
        )}
        <button type="button" className="button button--primary" onClick={onClose}>
          {t('common.close')}
        </button>
      </div>
    </Modal>
  )
}
