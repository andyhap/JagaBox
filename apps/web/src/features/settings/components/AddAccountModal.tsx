import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { errorMessage, fieldErrors } from '../../../lib/api/client'
import { createAccount } from '../../../lib/api/endpoints'
import type { Account } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { addAccountErrorsFromServer, validateAddAccount } from '../settingsForms'
import type { AddAccountErrors } from '../settingsForms'
import { SettingsField } from './SettingsField'

type AddAccountModalProps = {
  onCreated: (account: Account) => void
  onClose: () => void
}

type CreatedAccount = { email: string; temporaryPassword: string }

function focusFirstInvalid(errors: AddAccountErrors) {
  document.getElementById(errors.fullName ? 'add-account-name' : 'add-account-email')?.focus()
}

export function AddAccountModal({ onCreated, onClose }: AddAccountModalProps) {
  const t = useT()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<AddAccountErrors>({})
  const [notice, setNotice] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  // Held only in this component, so closing the modal discards the password for good.
  const [created, setCreated] = useState<CreatedAccount | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateAddAccount({ fullName, email }, t)
    setErrors(nextErrors)
    setNotice('')

    if (nextErrors.fullName || nextErrors.email) {
      focusFirstInvalid(nextErrors)
      return
    }

    setIsSaving(true)
    try {
      const { account, temporary_password } = await createAccount({ name: fullName, email })
      onCreated(account)
      setCreated({ email: account.email, temporaryPassword: temporary_password })
    } catch (error) {
      const fields = addAccountErrorsFromServer(fieldErrors(error, t))
      setErrors(fields)
      if (fields.fullName || fields.email) focusFirstInvalid(fields)
      else setNotice(t('addAccount.notCreated', { error: errorMessage(error, t) }))
    } finally {
      setIsSaving(false)
    }
  }

  async function handleCopy(temporaryPassword: string) {
    try {
      await navigator.clipboard.writeText(temporaryPassword)
      setNotice(t('common.copied'))
    } catch {
      setNotice(t('addAccount.copyFailed'))
    }
  }

  if (created) {
    return (
      <Modal
        title={t('addAccount.createdTitle')}
        description={t('addAccount.createdText', { email: created.email })}
        dismissable={false}
      >
        <div className="modal__body">
          <SettingsField
            id="add-account-temporary-password"
            label={t('addAccount.temporaryPassword')}
            value={created.temporaryPassword}
            autoComplete="off"
            readOnly
          />
        </div>

        <p className="modal__notice" role="status">
          {notice}
        </p>

        <div className="modal__actions">
          <button
            type="button"
            className="button button--secondary"
            onClick={() => handleCopy(created.temporaryPassword)}
            autoFocus
          >
            {t('addAccount.copy')}
          </button>
          <button type="button" className="button button--primary" onClick={onClose}>
            {t('common.done')}
          </button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      title={t('addAccount.title')}
      description={t('addAccount.text')}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id="add-account-name"
            label={t('addAccount.fullName')}
            value={fullName}
            onChange={setFullName}
            autoComplete="off"
            error={errors.fullName}
          />
          <SettingsField
            id="add-account-email"
            label={t('addAccount.email')}
            type="email"
            value={email}
            onChange={setEmail}
            autoComplete="off"
            error={errors.email}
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
            {t(isSaving ? 'addAccount.adding' : 'addAccount.title')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
