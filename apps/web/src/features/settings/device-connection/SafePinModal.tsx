import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError, fieldErrors } from '../../../lib/api/client'
import { saveSafePin } from '../../../lib/api/endpoints'
import type { SafePinStatus } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { SettingsField } from '../components/SettingsField'
import { actionErrorMessage, safePinErrorsFromServer, sanitizePinInput, validateSafePin } from './deviceConnectionStatus'
import type { SafePinErrors, SafePinValues } from './deviceConnectionStatus'

type SafePinModalProps = {
  onClose: () => void
  onSaved: (safePin: SafePinStatus) => void
  onStale: () => void
}

const fieldIds: Record<keyof SafePinValues, string> = {
  pin: 'safe-pin-new',
  confirmPin: 'safe-pin-confirm',
  currentPassword: 'safe-pin-password',
}

// The PIN lives only in this form's state, so closing the dialog discards it.
export function SafePinModal({ onClose, onSaved, onStale }: SafePinModalProps) {
  const t = useT()
  const [values, setValues] = useState<SafePinValues>({ pin: '', confirmPin: '', currentPassword: '' })
  const [errors, setErrors] = useState<SafePinErrors>({})
  const [notice, setNotice] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const update = (patch: Partial<SafePinValues>) => setValues((previous) => ({ ...previous, ...patch }))

  function showErrors(nextErrors: SafePinErrors) {
    setErrors(nextErrors)
    const field = (Object.keys(fieldIds) as (keyof SafePinValues)[]).find((key) => nextErrors[key])
    if (field) document.getElementById(fieldIds[field])?.focus()
    return field !== undefined
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (showErrors(validateSafePin(values, t))) return

    setIsSaving(true)
    setNotice(t('dc.pin.saving'))
    try {
      const { safe_pin } = await saveSafePin({
        pin: values.pin,
        confirm_pin: values.confirmPin,
        current_password: values.currentPassword,
      })
      onSaved(safe_pin)
    } catch (error) {
      setNotice('')
      const fields = safePinErrorsFromServer(fieldErrors(error, t))
      if (!showErrors(fields)) setNotice(t('dc.pin.notSaved', { error: actionErrorMessage(error, t) }))
      if (error instanceof ApiRequestError && error.code === 'not_registered') onStale()
      setIsSaving(false)
    }
  }

  return (
    <Modal
      title={t('dc.pin.modalTitle')}
      description={t('dc.pin.modalText')}
      onClose={isSaving ? undefined : onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id={fieldIds.pin}
            label={t('dc.pin.new')}
            type="password"
            inputMode="numeric"
            maxLength={6}
            autoComplete="off"
            value={values.pin}
            onChange={(pin) => update({ pin: sanitizePinInput(pin) })}
            helper={t('dc.pin.newHelp')}
            error={errors.pin}
          />
          <SettingsField
            id={fieldIds.confirmPin}
            label={t('dc.pin.confirm')}
            type="password"
            inputMode="numeric"
            maxLength={6}
            autoComplete="off"
            value={values.confirmPin}
            onChange={(confirmPin) => update({ confirmPin: sanitizePinInput(confirmPin) })}
            error={errors.confirmPin}
          />
          <SettingsField
            id={fieldIds.currentPassword}
            label={t('dc.key.masterPassword')}
            type="password"
            autoComplete="current-password"
            value={values.currentPassword}
            onChange={(currentPassword) => update({ currentPassword })}
            error={errors.currentPassword}
          />
        </div>

        <p className="modal__notice" role="status">
          {notice}
        </p>

        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onClose} disabled={isSaving}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="button button--primary" disabled={isSaving}>
            {isSaving ? t('common.saving') : t('dc.pin.save')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
