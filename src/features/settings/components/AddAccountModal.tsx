import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { ApiRequestError, errorMessage } from '../../../lib/api/client'
import { createAccount } from '../../../lib/api/endpoints'
import type { Account } from '../../../lib/api/endpoints'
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
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<AddAccountErrors>({})
  const [notice, setNotice] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  // Held only in this component, so closing the modal discards the password for good.
  const [created, setCreated] = useState<CreatedAccount | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateAddAccount({ fullName, email })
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
      const fields = error instanceof ApiRequestError ? addAccountErrorsFromServer(error.fields) : {}
      setErrors(fields)
      if (fields.fullName || fields.email) focusFirstInvalid(fields)
      else setNotice(`Account not created. ${errorMessage(error)}`)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleCopy(temporaryPassword: string) {
    try {
      await navigator.clipboard.writeText(temporaryPassword)
      setNotice('Copied.')
    } catch {
      setNotice('Could not copy automatically. Select the password and copy it.')
    }
  }

  if (created) {
    return (
      <Modal
        title="Account created"
        description={`Give this temporary password to ${created.email}. It is valid for 24 hours and will not be shown again.`}
        dismissable={false}
      >
        <div className="modal__body">
          <SettingsField
            id="add-account-temporary-password"
            label="Temporary password"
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
            Copy password
          </button>
          <button type="button" className="button button--primary" onClick={onClose}>
            Done
          </button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      title="Add account"
      description="Create a member account. A temporary password valid for 24 hours is shown once after creation."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} noValidate>
        <div className="modal__body">
          <SettingsField
            id="add-account-name"
            label="Full name"
            value={fullName}
            onChange={setFullName}
            autoComplete="off"
            error={errors.fullName}
          />
          <SettingsField
            id="add-account-email"
            label="Email address"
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
            Cancel
          </button>
          <button type="submit" className="button button--primary" disabled={isSaving}>
            {isSaving ? 'Adding…' : 'Add account'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
