import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { errorMessage, fieldErrors } from '../../../lib/api/client'
import { changePassword } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { changePasswordErrorsFromServer, MIN_PASSWORD_LENGTH, validateChangePassword } from '../settingsForms'
import type { ChangePasswordErrors, ChangePasswordValues } from '../settingsForms'
import { SettingsField } from './SettingsField'

type ChangePasswordModalProps = {
  // The first-login step: it cannot be dismissed, and its secondary action signs out.
  required?: boolean
  onClose: () => void | Promise<void>
  onChanged: () => void
}

const fieldIds: Record<keyof ChangePasswordValues, string> = {
  currentPassword: 'change-password-current',
  newPassword: 'change-password-new',
  confirmPassword: 'change-password-confirm',
}

function firstInvalidField(errors: ChangePasswordErrors) {
  return (Object.keys(fieldIds) as (keyof ChangePasswordValues)[]).find((field) => errors[field])
}

export function ChangePasswordModal({ required = false, onClose, onChanged }: ChangePasswordModalProps) {
  const t = useT()
  const [values, setValues] = useState<ChangePasswordValues>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState<ChangePasswordErrors>({})
  const [notice, setNotice] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const currentLabel = t(required ? 'password.temporary' : 'password.current')

  const update = (patch: Partial<ChangePasswordValues>) => setValues((previous) => ({ ...previous, ...patch }))

  function showErrors(nextErrors: ChangePasswordErrors) {
    setErrors(nextErrors)
    const field = firstInvalidField(nextErrors)
    if (field) document.getElementById(fieldIds[field])?.focus()
    return field !== undefined
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')

    const { currentPassword, ...others } = validateChangePassword(values, t)
    const nextErrors = {
      ...others,
      ...(currentPassword && { currentPassword: t(required ? 'validation.temporaryPassword' : 'validation.currentPassword') }),
    }
    if (showErrors(nextErrors)) return

    setIsBusy(true)
    try {
      await changePassword({
        current_password: values.currentPassword,
        new_password: values.newPassword,
        confirm_password: values.confirmPassword,
      })
      onChanged()
    } catch (error) {
      const fields = changePasswordErrorsFromServer(fieldErrors(error, t))
      if (!showErrors(fields)) setNotice(errorMessage(error, t))
      setIsBusy(false)
    }
  }

  async function handleSecondaryAction() {
    setIsBusy(true)
    setNotice('')
    try {
      await onClose()
    } catch (error) {
      setNotice(errorMessage(error, t))
      setIsBusy(false)
    }
  }

  return (
    <Modal
      title={t(required ? 'password.requiredTitle' : 'password.changeTitle')}
      description={t(required ? 'password.requiredText' : 'password.changeText')}
      onClose={onClose}
      dismissable={!required}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id={fieldIds.currentPassword}
            label={currentLabel}
            type="password"
            autoComplete="current-password"
            value={values.currentPassword}
            onChange={(currentPassword) => update({ currentPassword })}
            error={errors.currentPassword}
          />
          <SettingsField
            id={fieldIds.newPassword}
            label={t('password.new')}
            type="password"
            autoComplete="new-password"
            value={values.newPassword}
            onChange={(newPassword) => update({ newPassword })}
            helper={t('password.atLeast', { n: MIN_PASSWORD_LENGTH })}
            error={errors.newPassword}
          />
          <SettingsField
            id={fieldIds.confirmPassword}
            label={t('password.confirm')}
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
          <button type="button" className="button button--ghost" onClick={handleSecondaryAction} disabled={isBusy}>
            {t(required ? 'common.signOut' : 'common.cancel')}
          </button>
          <button type="submit" className="button button--primary" disabled={isBusy}>
            {t(isBusy ? 'common.saving' : 'common.save')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
