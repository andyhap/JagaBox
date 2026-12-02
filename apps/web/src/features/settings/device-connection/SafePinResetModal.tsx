import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError, fieldErrors } from '../../../lib/api/client'
import { resetSafePin } from '../../../lib/api/endpoints'
import type { SafePinStatus } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { SettingsField } from '../components/SettingsField'
import { actionErrorMessage } from './deviceConnectionStatus'

type SafePinResetModalProps = {
  onClose: () => void
  onReset: (safePin: SafePinStatus) => void
  onStale: () => void
}

const PASSWORD_ID = 'safe-pin-reset-password'

// JB-013: back to the firmware PIN, confirmed with the Master's password like a PIN save.
export function SafePinResetModal({ onClose, onReset, onStale }: SafePinResetModalProps) {
  const t = useT()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [isResetting, setIsResetting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (!password) {
      setError(t('validation.password'))
      document.getElementById(PASSWORD_ID)?.focus()
      return
    }
    setError('')
    setIsResetting(true)
    try {
      const { safe_pin } = await resetSafePin(password)
      onReset(safe_pin)
    } catch (caught) {
      const passwordError = fieldErrors(caught, t).current_password
      if (passwordError) {
        setError(passwordError)
        document.getElementById(PASSWORD_ID)?.focus()
      } else {
        setNotice(t('dc.pin.resetFailed', { error: actionErrorMessage(caught, t) }))
      }
      if (caught instanceof ApiRequestError && (caught.code === 'not_registered' || caught.code === 'safe_pin_not_set')) {
        onStale()
      }
      setIsResetting(false)
    }
  }

  return (
    <Modal title={t('dc.pin.resetTitle')} description={t('dc.pin.resetText')} onClose={isResetting ? undefined : onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id={PASSWORD_ID}
            label={t('dc.key.masterPassword')}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            error={error}
          />
        </div>

        <p className="modal__notice" role="status">
          {notice}
        </p>

        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onClose} disabled={isResetting}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="button button--danger" disabled={isResetting}>
            {isResetting ? t('dc.pin.resetting') : t('dc.pin.resetConfirm')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
