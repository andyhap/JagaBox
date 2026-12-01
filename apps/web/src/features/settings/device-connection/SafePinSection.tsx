import { useState } from 'react'
import { LockIcon, PencilIcon, RefreshIcon } from '../../../components/ui/icons'
import type { SafePinStatus } from '../../../lib/api/endpoints'
import { safePinView } from './deviceConnectionStatus'
import { SafePinModal } from './SafePinModal'
import { SectionHeader, StatusBadge } from './SectionParts'

type SafePinSectionProps = {
  safePin: SafePinStatus
  isRegistered: boolean
  now: number
  onSaved: (safePin: SafePinStatus) => void
  onStale: () => void
}

// Master only; the page leaves this section out for a Member (handoff section 10).
export function SafePinSection({ safePin, isRegistered, now, onSaved, onStale }: SafePinSectionProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const view = safePinView(safePin, now)

  function handleSaved(saved: SafePinStatus) {
    setIsEditing(false)
    setNotice('PIN saved. Waiting for the safe to apply it.')
    onSaved(saved)
  }

  return (
    <section className="panel dc-section" aria-labelledby="dc-safe-pin-title">
      <SectionHeader
        id="dc-safe-pin-title"
        Icon={LockIcon}
        title="Safe PIN"
        subtitle="Atur PIN brankas (6 digit, tiap digit 1–4) dan sinkronkan ke perangkat."
      />

      <div className="dc-pin-row">
        <div className="dc-pin-row__status">
          <p className="dc-pin-row__title">Status PIN</p>
          <p className="dc-pin-row__text">{view.pinStatusText}</p>
        </div>
        <div className="dc-pin-row__indicator">
          {view.firmwarePinIndicator && <StatusBadge tone="warning" label={view.firmwarePinIndicator} />}
        </div>
        <div className="dc-pin-row__sync">
          <RefreshIcon className="dc-pin-row__sync-icon" />
          <div>
            <p className="dc-pin-row__label">Status Sinkronisasi</p>
            <p className="dc-pin-row__value">{view.syncLabel}</p>
            {view.syncDetail && <p className="dc-pin-row__detail">{view.syncDetail}</p>}
          </div>
        </div>
        <button
          type="button"
          className="button button--primary dc-pin-row__action"
          onClick={() => {
            setNotice('')
            setIsEditing(true)
          }}
          disabled={!isRegistered}
        >
          <PencilIcon className="dc-button__icon" />
          Atur PIN
        </button>
      </div>

      {!isRegistered && <p className="dc-section__note">Register the SmartSafe before setting a PIN.</p>}

      <p className="settings-notice" role="status">
        {notice}
      </p>

      {isEditing && <SafePinModal onClose={() => setIsEditing(false)} onSaved={handleSaved} onStale={onStale} />}
    </section>
  )
}
