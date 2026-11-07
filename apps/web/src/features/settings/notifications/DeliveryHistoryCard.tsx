import { useState } from 'react'
import type { ComponentType } from 'react'
import { ArrowUpRightIcon, CheckIcon, CrossIcon, HistoryIcon, RefreshIcon } from '../../../components/ui/icons'
import { BACKEND_NOT_CONNECTED, deliveryStatusLabels, sampleDeliveries, sampleSummary } from './demoData'
import { DeliveryHistoryModal } from './DeliveryHistoryModal'

type SummaryTile = {
  value: number
  label: string
  tone: 'sent' | 'delivered' | 'failed'
  Icon: ComponentType<{ className?: string }>
}

const summary: SummaryTile[] = [
  { value: sampleSummary.sent, label: 'Sent · 24h', tone: 'sent', Icon: ArrowUpRightIcon },
  { value: sampleSummary.delivered, label: 'Delivered', tone: 'delivered', Icon: CheckIcon },
  { value: sampleSummary.failed, label: 'Failed', tone: 'failed', Icon: CrossIcon },
]

// Sample records only (handoff section 6): real counts and rows must come from verified
// delivery results on the backend.
export function DeliveryHistoryCard() {
  const [notice, setNotice] = useState('')
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)

  return (
    <section className="channel-card delivery-card" aria-labelledby="delivery-title">
      <header className="channel-card__header">
        <span className="channel-card__mark" aria-hidden="true">
          <HistoryIcon className="channel-card__mark-icon" />
        </span>
        <div className="channel-card__heading">
          <h3 className="channel-card__title" id="delivery-title">
            Delivery history
          </h3>
          <p className="channel-card__subtitle">Illustrative sample records · last 24 hours</p>
        </div>
        <button
          type="button"
          className="button button--soft delivery-card__refresh"
          onClick={() => setNotice(`Still showing sample records. ${BACKEND_NOT_CONNECTED}`)}
        >
          <RefreshIcon className="button__icon" />
          Refresh
        </button>
      </header>

      <ul className="delivery-summary" aria-label="Sample delivery summary">
        {summary.map(({ value, label, tone, Icon }) => (
          <li key={tone} className="delivery-summary__item">
            <span className={`delivery-summary__icon delivery-summary__icon--${tone}`} aria-hidden="true">
              <Icon className="delivery-summary__glyph" />
            </span>
            <span>
              <span className="delivery-summary__value">{value}</span>
              <span className="delivery-summary__label">{label}</span>
            </span>
          </li>
        ))}
      </ul>

      <table className="delivery-table">
        <caption className="visually-hidden">Recent sample deliveries</caption>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Event</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {sampleDeliveries.map((delivery) => (
            <tr key={delivery.id}>
              <td className="delivery-table__time">
                <time>{delivery.time}</time>
              </td>
              <td className="delivery-table__event">{delivery.event}</td>
              <td>
                <span className={`delivery-status delivery-status--${delivery.status}`}>
                  {deliveryStatusLabels[delivery.status]}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <button type="button" className="delivery-card__more" onClick={() => setIsHistoryOpen(true)}>
        View full history <span aria-hidden="true">→</span>
      </button>

      <p className="settings-notice" role="status">
        {notice}
      </p>

      {isHistoryOpen && <DeliveryHistoryModal onClose={() => setIsHistoryOpen(false)} />}
    </section>
  )
}
