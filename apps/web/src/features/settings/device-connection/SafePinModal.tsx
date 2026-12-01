import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError } from '../../../lib/api/client'
import { saveSafePin } from '../../../lib/api/endpoints'
import type { SafePinStatus } from '../../../lib/api/endpoints'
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
    if (showErrors(validateSafePin(values))) return

    setIsSaving(true)
    setNotice('Saving the PIN…')
    try {
      const { safe_pin } = await saveSafePin({
        pin: values.pin,
        confirm_pin: values.confirmPin,
        current_password: values.currentPassword,
      })
      onSaved(safe_pin)
    } catch (error) {
      setNotice('')
      const fields = error instanceof ApiRequestError ? safePinErrorsFromServer(error.fields) : {}
      if (!showErrors(fields)) setNotice(`PIN not saved. ${actionErrorMessage(error)}`)
      if (error instanceof ApiRequestError && error.code === 'not_registered') onStale()
      setIsSaving(false)
    }
  }

  return (
    <Modal
      title="Set safe PIN"
      description="Use 6 digits, each from 1 to 4 (buttons B1–B4). The PIN is not shown again after it is saved."
      onClose={isSaving ? undefined : onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id={fieldIds.pin}
            label="New PIN"
            type="password"
            inputMode="numeric"
            maxLength={6}
            autoComplete="off"
            value={values.pin}
            onChange={(pin) => update({ pin: sanitizePinInput(pin) })}
            helper="6 digits, each 1–4"
            error={errors.pin}
          />
          <SettingsField
            id={fieldIds.confirmPin}
            label="Confirm PIN"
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
            label="Master password"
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
            Cancel
          </button>
          <button type="submit" className="button button--primary" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save PIN'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
