import { useEffect, useState } from 'react'
import type { ComponentType } from 'react'
import { ArrowUpRightIcon, CheckIcon, CrossIcon, HistoryIcon, RefreshIcon } from '../../../components/ui/icons'
import { errorMessage } from '../../../lib/api/client'
import { fetchDeliveries } from '../../../lib/api/endpoints'
import type { DeliveryHistory } from '../../../lib/api/endpoints'
import { getT, useT } from '../../../lib/i18n'
import type { MessageKey } from '../../../lib/i18n'
import { DeliveryHistoryModal } from './DeliveryHistoryModal'
import { categoryText, deliveryStatusLabel, failureReason, shortDeliveryTime } from './notificationLabels'

const CARD_ROWS = 4
// While a message is still being sent or retried, the card checks again on its own.
const PENDING_REFRESH_MS = 10_000

type SummaryTile = {
  key: 'sent' | 'delivered' | 'failed'
  label: MessageKey
  Icon: ComponentType<{ className?: string }>
}

const tiles: SummaryTile[] = [
  { key: 'sent', label: 'delivery.sent24h', Icon: ArrowUpRightIcon },
  { key: 'delivered', label: 'delivery.delivered', Icon: CheckIcon },
  { key: 'failed', label: 'delivery.failed', Icon: CrossIcon },
]

type DeliveryHistoryCardProps = {
  // Changes when something else added a delivery, such as a test message.
  version?: number
}

// Read-only, so the Master and a Member see the same card (docs/system-design/authorization.md).
export function DeliveryHistoryCard({ version = 0 }: DeliveryHistoryCardProps) {
  const t = useT()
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
        if (isCurrent) setLoadError(errorMessage(error, getT()))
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

  const refreshButton = (placement: string) => (
    <button
      type="button"
      className={`button button--compact button--secondary ${placement}`}
      onClick={refresh}
      disabled={isRefreshing}
    >
      <RefreshIcon className="button__icon" />
      {t(isRefreshing && history ? 'delivery.refreshing' : 'delivery.refresh')}
    </button>
  )

  const hasPending = history?.deliveries.some((delivery) => delivery.status === 'pending') ?? false
  useEffect(() => {
    if (!hasPending) return
    const timer = setTimeout(() => setReloadKey((key) => key + 1), PENDING_REFRESH_MS)
    return () => clearTimeout(timer)
  }, [hasPending, history])

  return (
    <section className="card-row channel-card delivery-card" aria-labelledby="delivery-title" aria-busy={isRefreshing}>
      <header className="channel-card__header">
        <span className="channel-card__mark" aria-hidden="true">
          <HistoryIcon className="channel-card__mark-icon" />
        </span>
        <div className="channel-card__heading">
          <h3 className="channel-card__title" id="delivery-title">
            {t('delivery.title')}
          </h3>
          <p className="channel-card__subtitle">{t('delivery.subtitle')}</p>
        </div>
        {refreshButton('delivery-card__refresh')}
      </header>

      {!history && !loadError && (
        <p className="delivery-card__state" role="status">
          {t('common.loading')}
        </p>
      )}

      {!history && loadError && (
        <p className="delivery-card__state delivery-card__state--error" role="alert">
          {t('delivery.loadFailedRefresh', { error: loadError })}
        </p>
      )}

      {history && (
        <>
          <ul className="delivery-summary" aria-label={t('delivery.summaryLabel')}>
            {tiles.map(({ key, label, Icon }) => (
              <li key={key} className="card-row delivery-summary__item">
                <span className={`delivery-summary__icon delivery-summary__icon--${key}`} aria-hidden="true">
                  <Icon className="delivery-summary__glyph" />
                </span>
                <span>
                  <span className="delivery-summary__value">{history.summary[key]}</span>
                  <span className="delivery-summary__label">{t(label)}</span>
                </span>
              </li>
            ))}
          </ul>

          {history.deliveries.length === 0 ? (
            <p className="delivery-card__state">{t('delivery.empty')}</p>
          ) : (
            <table className="delivery-table">
              <caption className="visually-hidden">{t('delivery.recentCaption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('delivery.time')}</th>
                  <th scope="col">{t('delivery.event')}</th>
                  <th scope="col">{t('delivery.status')}</th>
                </tr>
              </thead>
              <tbody>
                {history.deliveries.map((delivery) => (
                  <tr key={delivery.id}>
                    <td className="delivery-table__time">
                      <time dateTime={delivery.sent_at}>{shortDeliveryTime(delivery.sent_at, loadedAt, t.language)}</time>
                    </td>
                    <td className="delivery-table__event">{categoryText(delivery.category, t).label}</td>
                    <td>
                      <span
                        className={`delivery-status delivery-status--${delivery.status}`}
                        title={failureReason(delivery.error_code, t)}
                      >
                        {deliveryStatusLabel(delivery.status, t)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {loadError && (
            <p className="settings-notice" role="alert">
              {t('delivery.refreshFailed', { error: loadError })}
            </p>
          )}

        </>
      )}

      {/* Phones move Refresh from the header to this row, beside the history link (Notifications.css). */}
      <div className="delivery-card__footer">
        {history && history.deliveries.length > 0 && (
          <button type="button" className="delivery-card__more" onClick={() => setIsHistoryOpen(true)}>
            {t('delivery.viewAll')} <span aria-hidden="true">→</span>
          </button>
        )}
        {refreshButton('delivery-card__refresh delivery-card__refresh--footer')}
      </div>

      {isHistoryOpen && <DeliveryHistoryModal onClose={() => setIsHistoryOpen(false)} />}
    </section>
  )
}
