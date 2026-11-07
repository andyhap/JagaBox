import { useEffect, useState } from 'react'
import type { ComponentType } from 'react'
import { ArrowUpRightIcon, CheckIcon, CrossIcon, HistoryIcon, RefreshIcon } from '../../../components/ui/icons'
import { errorMessage } from '../../../lib/api/client'
import { fetchDeliveries } from '../../../lib/api/endpoints'
import type { DeliveryHistory } from '../../../lib/api/endpoints'
import { DeliveryHistoryModal } from './DeliveryHistoryModal'
import { categoryText, deliveryStatusLabels, failureReason, shortDeliveryTime } from './notificationLabels'

const CARD_ROWS = 4
// While a message is still being sent or retried, the card checks again on its own.
const PENDING_REFRESH_MS = 10_000

type SummaryTile = {
  key: 'sent' | 'delivered' | 'failed'
  label: string
  Icon: ComponentType<{ className?: string }>
}

const tiles: SummaryTile[] = [
  { key: 'sent', label: 'Sent · 24h', Icon: ArrowUpRightIcon },
  { key: 'delivered', label: 'Delivered', Icon: CheckIcon },
  { key: 'failed', label: 'Failed', Icon: CrossIcon },
]

type DeliveryHistoryCardProps = {
  // Changes when something else added a delivery, such as a test message.
  version?: number
}

// Read-only, so the Master and a Member see the same card (docs/system-design/authorization.md).
export function DeliveryHistoryCard({ version = 0 }: DeliveryHistoryCardProps) {
  const [history, setHistory] = useState<DeliveryHistory | null>(null)
  const [loadError, setLoadError] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [loadedAt, setLoadedAt] = useState(() => Date.now())
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)

  useEffect(() => {
    let isCurrent = true
    fetchDeliveries({ limit: CARD_ROWS })
      .then((result) => {
        if (!isCurrent) return
        setHistory(result)
        setLoadedAt(Date.now())
        setLoadError('')
      })
      .catch((error: unknown) => {
        if (isCurrent) setLoadError(errorMessage(error))
      })
      .finally(() => {
        if (isCurrent) setIsRefreshing(false)
      })
    return () => {
      isCurrent = false
    }
  }, [version, reloadKey])

  function refresh() {
    setIsRefreshing(true)
    setReloadKey((key) => key + 1)
  }

  const hasPending = history?.deliveries.some((delivery) => delivery.status === 'pending') ?? false
  useEffect(() => {
    if (!hasPending) return
    const timer = setTimeout(() => setReloadKey((key) => key + 1), PENDING_REFRESH_MS)
    return () => clearTimeout(timer)
  }, [hasPending, history])

  return (
    <section className="channel-card delivery-card" aria-labelledby="delivery-title" aria-busy={isRefreshing}>
      <header className="channel-card__header">
        <span className="channel-card__mark" aria-hidden="true">
          <HistoryIcon className="channel-card__mark-icon" />
        </span>
        <div className="channel-card__heading">
          <h3 className="channel-card__title" id="delivery-title">
            Delivery history
          </h3>
          <p className="channel-card__subtitle">Telegram messages · summary of the last 24 hours</p>
        </div>
        <button
          type="button"
          className="button button--soft delivery-card__refresh"
          onClick={refresh}
          disabled={isRefreshing}
        >
          <RefreshIcon className="button__icon" />
          {isRefreshing && history ? 'Refreshing…' : 'Refresh'}
        </button>
      </header>

      {!history && !loadError && (
        <p className="delivery-card__state" role="status">
          Loading…
        </p>
      )}

      {!history && loadError && (
        <p className="delivery-card__state delivery-card__state--error" role="alert">
          Couldn't load delivery history. {loadError} Use Refresh to try again.
        </p>
      )}

      {history && (
        <>
          <ul className="delivery-summary" aria-label="Delivery summary, last 24 hours">
            {tiles.map(({ key, label, Icon }) => (
              <li key={key} className="delivery-summary__item">
                <span className={`delivery-summary__icon delivery-summary__icon--${key}`} aria-hidden="true">
                  <Icon className="delivery-summary__glyph" />
                </span>
                <span>
                  <span className="delivery-summary__value">{history.summary[key]}</span>
                  <span className="delivery-summary__label">{label}</span>
                </span>
              </li>
            ))}
          </ul>

          {history.deliveries.length === 0 ? (
            <p className="delivery-card__state">No notifications sent yet.</p>
          ) : (
            <table className="delivery-table">
              <caption className="visually-hidden">Most recent Telegram deliveries</caption>
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Event</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {history.deliveries.map((delivery) => (
                  <tr key={delivery.id}>
                    <td className="delivery-table__time">
                      <time dateTime={delivery.sent_at}>{shortDeliveryTime(delivery.sent_at, loadedAt)}</time>
                    </td>
                    <td className="delivery-table__event">{categoryText(delivery.category).label}</td>
                    <td>
                      <span
                        className={`delivery-status delivery-status--${delivery.status}`}
                        title={failureReason(delivery.error_code)}
                      >
                        {deliveryStatusLabels[delivery.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {loadError && (
            <p className="settings-notice" role="alert">
              Couldn't refresh. {loadError}
            </p>
          )}

          {history.deliveries.length > 0 && (
            <button type="button" className="delivery-card__more" onClick={() => setIsHistoryOpen(true)}>
              View full history <span aria-hidden="true">→</span>
            </button>
          )}
        </>
      )}

      {isHistoryOpen && <DeliveryHistoryModal onClose={() => setIsHistoryOpen(false)} />}
    </section>
  )
}
