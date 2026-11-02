import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../components/ui/Modal'
import { ApiRequestError, errorMessage } from '../../lib/api/client'
import { resetPassword } from '../../lib/api/endpoints'
import { SettingsField } from '../settings/components/SettingsField'
import { MIN_PASSWORD_LENGTH, validateNewPassword } from '../settings/settingsForms'
import type { NewPasswordErrors } from '../settings/settingsForms'

type NewPasswordModalProps = {
  recoveryGrant: string
  onCancel: () => void
  onDone: () => void
}

export function NewPasswordModal({ recoveryGrant, onCancel, onDone }: NewPasswordModalProps) {
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [errors, setErrors] = useState<NewPasswordErrors>({})
  const [notice, setNotice] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  function showErrors(nextErrors: NewPasswordErrors) {
    setErrors(nextErrors)
    if (nextErrors.newPassword) document.getElementById('recovery-new-password')?.focus()
    else if (nextErrors.confirmPassword) document.getElementById('recovery-confirm-password')?.focus()
    return Boolean(nextErrors.newPassword || nextErrors.confirmPassword)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (showErrors(validateNewPassword({ newPassword, confirmPassword }))) return

    setIsSaving(true)
    try {
      await resetPassword({
        recovery_grant: recoveryGrant,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      onDone()
    } catch (error) {
      const fields = error instanceof ApiRequestError ? error.fields : {}
      const serverErrors = { newPassword: fields.new_password, confirmPassword: fields.confirm_password }
      if (!showErrors(serverErrors)) setNotice(errorMessage(error))
      setIsSaving(false)
    }
  }

  return (
    <Modal
      title="Set a new password"
      description="Every device signed in to this account will be signed out."
      dismissable={false}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id="recovery-new-password"
            label="New password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={setNewPassword}
            helper={`At least ${MIN_PASSWORD_LENGTH} characters`}
            error={errors.newPassword}
          />
          <SettingsField
            id="recovery-confirm-password"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            error={errors.confirmPassword}
          />
        </div>

        <p className="modal__notice" role="status">
          {notice}
        </p>

        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onCancel} disabled={isSaving}>
            Cancel
          </button>
          <button type="submit" className="button button--primary" disabled={isSaving}>
            {isSaving ? 'Saving…' : 'Save password'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
