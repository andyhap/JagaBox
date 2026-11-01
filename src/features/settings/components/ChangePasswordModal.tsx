import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { MIN_PASSWORD_LENGTH, validateChangePassword } from '../settingsForms'
import type { ChangePasswordErrors, ChangePasswordValues } from '../settingsForms'
import { SettingsField } from './SettingsField'

type ChangePasswordModalProps = {
  onClose: () => void
}

const fieldIds: Record<keyof ChangePasswordValues, string> = {
  currentPassword: 'change-password-current',
  newPassword: 'change-password-new',
  confirmPassword: 'change-password-confirm',
}

export function ChangePasswordModal({ onClose }: ChangePasswordModalProps) {
  const [values, setValues] = useState<ChangePasswordValues>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<ChangePasswordErrors>({})
  const [notice, setNotice] = useState('')

  const update = (patch: Partial<ChangePasswordValues>) => setValues((previous) => ({ ...previous, ...patch }))

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateChangePassword(values)
    setErrors(nextErrors)

    const firstInvalid = (Object.keys(fieldIds) as (keyof ChangePasswordValues)[]).find((field) => nextErrors[field])
    if (firstInvalid) {
      setNotice('')
      document.getElementById(fieldIds[firstInvalid])?.focus()
      return
    }

    // No password API exists yet, so nothing is sent and no change is reported.
    setNotice('Password not changed. Changing your password will be available once the backend is ready.')
  }

  return (
    <Modal title="Change password" description="Other devices are signed out after a password change." onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id={fieldIds.currentPassword}
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={values.currentPassword}
            onChange={(currentPassword) => update({ currentPassword })}
            error={errors.currentPassword}
          />
          <SettingsField
            id={fieldIds.newPassword}
            label="New password"
            type="password"
            autoComplete="new-password"
            value={values.newPassword}
            onChange={(newPassword) => update({ newPassword })}
            helper={`At least ${MIN_PASSWORD_LENGTH} characters`}
            error={errors.newPassword}
          />
          <SettingsField
            id={fieldIds.confirmPassword}
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={(confirmPassword) => update({ confirmPassword })}
            error={errors.confirmPassword}
          />
        </div>

        <p className="modal__notice" role="status">
          {notice}
        </p>

        <div className="modal__actions">
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button--primary">
            Save
          </button>
        </div>
      </form>
    </Modal>
  )
}
