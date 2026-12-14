import { useState } from 'react'
import { LockIcon, PencilIcon, RefreshIcon } from '../../../components/ui/icons'
import type { SafePinStatus } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { safePinView } from './deviceConnectionStatus'
import { SafePinModal } from './SafePinModal'
import { SafePinResetModal } from './SafePinResetModal'
import { CardHeader } from '../../../components/layout/CardHeader'
import { Badge } from './SectionParts'

type SafePinSectionProps = {
  safePin: SafePinStatus
  isRegistered: boolean
  now: number
  onSaved: (safePin: SafePinStatus) => void
  onStale: () => void
}

// Master only; the page leaves this section out for a Member (handoff section 10).
export function SafePinSection({ safePin, isRegistered, now, onSaved, onStale }: SafePinSectionProps) {
  const t = useT()
  const [isEditing, setIsEditing] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  // Only a PIN set from the web can be taken back (JB-013 decisions).
  const canReset = isRegistered && safePin.mode === 'custom'
  const [notice, setNotice] = useState('')
  const view = safePinView(safePin, now, t)

  function handleSaved(saved: SafePinStatus) {
    setIsEditing(false)
    setNotice(t('dc.pin.saved'))
    onSaved(saved)
  }

  function handleReset(saved: SafePinStatus) {
    setIsResetting(false)
    setNotice(t('dc.pin.resetDone'))
    onSaved(saved)
  }

  return (
    <section className="panel dc-section" aria-labelledby="dc-safe-pin-title">
      <CardHeader
        id="dc-safe-pin-title"
        Icon={LockIcon}
        title={t('dc.pin.title')}
        subtitle={t('dc.pin.subtitle')}
      />

      <div className="card-row dc-pin-row">
        <div className="dc-pin-row__status">
          <p className="dc-pin-row__title">{t('dc.pin.status')}</p>
          <p className="dc-pin-row__text">{view.pinStatusText}</p>
        </div>
        <div className="dc-pin-row__indicator">
          {view.firmwarePinIndicator && <Badge tone="warning" text={view.firmwarePinIndicator} />}
        </div>
        <div className="dc-pin-row__sync">
          <RefreshIcon className="dc-pin-row__sync-icon" />
          <div>
            <p className="dc-pin-row__label">{t('dc.pin.syncStatus')}</p>
            <p className="dc-pin-row__value">{view.syncLabel}</p>
            {view.syncDetail && <p className="dc-pin-row__detail">{view.syncDetail}</p>}
          </div>
        </div>
        <div className="dc-pin-row__actions">
          <button
            type="button"
            className="button button--compact button--primary"
            onClick={() => {
              setNotice('')
              setIsEditing(true)
            }}
            disabled={!isRegistered}
          >
            <PencilIcon className="button__icon" />
            {t('dc.pin.set')}
          </button>
          {canReset && (
            <button
              type="button"
              className="button button--compact button--secondary"
              onClick={() => {
                setNotice('')
                setIsResetting(true)
              }}
            >
              {t('dc.pin.reset')}
            </button>
          )}
        </div>
      </div>

      {!isRegistered && <p className="dc-section__note">{t('dc.pin.registerFirst')}</p>}

      <p className="settings-notice" role="status">
        {notice}
      </p>

      {isEditing && <SafePinModal onClose={() => setIsEditing(false)} onSaved={handleSaved} onStale={onStale} />}
      {isResetting && (
        <SafePinResetModal onClose={() => setIsResetting(false)} onReset={handleReset} onStale={onStale} />
      )}
    </section>
  )
}
