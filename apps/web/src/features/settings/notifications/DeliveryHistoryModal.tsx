import { useMemo, useState } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { formatWibDateTime } from '../../../lib/formatTime'
import { moveSamplesToRecentDays } from '../../../lib/sampleDates'
import { deliveryStatusLabels, sampleHistory } from './demoData'

// Read-only, so the Master and a Member see the same list. Sample records only until the
// delivery API exists; the full-history screen has no Figma frame, so it reuses the modal.
export function DeliveryHistoryModal({ onClose }: { onClose: () => void }) {
  const [now] = useState(() => Date.now())
  const entries = useMemo(() => moveSamplesToRecentDays(sampleHistory, 'sentAt', now), [now])

  return (
    <Modal
      title="Delivery history"
      description="Illustrative sample records from the last few days. Times are in WIB."
      onClose={onClose}
      className="history-modal"
    >
      <div className="history-modal__body">
        <table className="delivery-table history-table">
          <caption className="visually-hidden">Sample Telegram deliveries, newest first</caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Event</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td className="history-table__time">
                  <time dateTime={entry.sentAt}>{formatWibDateTime(entry.sentAt, '\n')}</time>
                </td>
                <td>
                  <span className="delivery-table__event">{entry.event}</span>
                  {entry.failureReason && <span className="history-table__reason">{entry.failureReason}</span>}
                </td>
                <td>
                  <span className={`delivery-status delivery-status--${entry.status}`}>
                    {deliveryStatusLabels[entry.status]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="modal__actions">
        <button type="button" className="button button--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  )
}
