import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../components/ui/Modal'
import { errorMessage, fieldErrors } from '../../lib/api/client'
import { resetPassword } from '../../lib/api/endpoints'
import { useT } from '../../lib/i18n'
import { SettingsField } from '../settings/components/SettingsField'
import { MIN_PASSWORD_LENGTH, validateNewPassword } from '../settings/settingsForms'
import type { NewPasswordErrors } from '../settings/settingsForms'

type NewPasswordModalProps = {
  recoveryGrant: string
  onCancel: () => void
  onDone: () => void
}

export function NewPasswordModal({ recoveryGrant, onCancel, onDone }: NewPasswordModalProps) {
  const t = useT()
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
    if (showErrors(validateNewPassword({ newPassword, confirmPassword }, t))) return

    setIsSaving(true)
    try {
      await resetPassword({
        recovery_grant: recoveryGrant,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      onDone()
    } catch (error) {
      const fields = fieldErrors(error, t)
      const serverErrors = { newPassword: fields.new_password, confirmPassword: fields.confirm_password }
      if (!showErrors(serverErrors)) setNotice(errorMessage(error, t))
      setIsSaving(false)
    }
  }

  return (
    <Modal
      title={t('forgot.newPasswordTitle')}
      description={t('forgot.newPasswordText')}
      dismissable={false}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id="recovery-new-password"
            label={t('password.new')}
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={setNewPassword}
            helper={t('password.atLeast', { n: MIN_PASSWORD_LENGTH })}
            error={errors.newPassword}
          />
          <SettingsField
            id="recovery-confirm-password"
            label={t('password.confirm')}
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
            {t('common.cancel')}
          </button>
          <button type="submit" className="button button--primary" disabled={isSaving}>
            {isSaving ? t('common.saving') : t('forgot.savePassword')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
