import { useEffect, useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { Pagination } from '../../../components/ui/Pagination'
import { errorMessage } from '../../../lib/api/client'
import { fetchDeliveries } from '../../../lib/api/endpoints'
import type { NotificationDelivery } from '../../../lib/api/endpoints'
import { formatWibDateTime } from '../../../lib/formatTime'
import { getT, useT } from '../../../lib/i18n'
import { pageCountOf } from '../../../lib/pageItems'
import { categoryText, deliveryStatusLabel, failureReason } from './notificationLabels'

// Ten rows keep the modal short enough to page through instead of scrolling.
const PAGE_SIZE = 10

// Read-only, so the Master and a Member see the same list. The full-history screen has no
// Figma frame, so it reuses the modal (project owner, 7 Nov 2026).
export function DeliveryHistoryModal({ onClose }: { onClose: () => void }) {
  const t = useT()
  const [entries, setEntries] = useState<NotificationDelivery[] | null>(null)
  const [total, setTotal] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  // The page to load; a new object, even with the same page, loads it again.
  const [request, setRequest] = useState({ page: 1 })
  const pageCount = pageCountOf(total, PAGE_SIZE)

  useEffect(() => {
    let isCurrent = true
    fetchDeliveries({ limit: PAGE_SIZE, page: request.page })
      .then((result) => {
        if (!isCurrent) return
        // Rows deleted since the last count can leave this page empty; go back to the last one.
        const lastPage = pageCountOf(result.total, PAGE_SIZE)
        if (result.deliveries.length === 0 && request.page > lastPage) {
          setRequest({ page: lastPage })
          return
        }
        setEntries(result.deliveries)
        setTotal(result.total)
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

  function load(page: number) {
    setIsLoading(true)
    setLoadError('')
    setRequest({ page })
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

      {pageCount > 1 && (
        <div className="history-modal__pages">
          <Pagination page={request.page} pageCount={pageCount} onChange={load} label={t('delivery.pagesLabel')} />
        </div>
      )}

      <div className="modal__actions">
        {loadError && (
          <button type="button" className="button button--secondary" onClick={() => load(request.page)} disabled={isLoading}>
            {t(isLoading ? 'common.loading' : 'common.tryAgain')}
          </button>
        )}
        <button type="button" className="button button--primary" onClick={onClose}>
          {t('common.close')}
        </button>
      </div>
    </Modal>
  )
}
