import { useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from '../../../components/ui/Modal'
import { validateAddAccount } from '../settingsForms'
import type { AddAccountErrors } from '../settingsForms'
import { SettingsField } from './SettingsField'

type AddAccountModalProps = {
  onClose: () => void
}

export function AddAccountModal({ onClose }: AddAccountModalProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<AddAccountErrors>({})
  const [notice, setNotice] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateAddAccount({ fullName, email })
    setErrors(nextErrors)

    if (nextErrors.fullName || nextErrors.email) {
      setNotice('')
      document.getElementById(nextErrors.fullName ? 'add-account-name' : 'add-account-email')?.focus()
      return
    }

    // No accounts API exists yet, so no account or temporary password is created here.
    setNotice('Account not created. Adding accounts will be available once the backend is ready.')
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
          <button type="button" className="button button--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="button button--primary">
            Add account
          </button>
        </div>
      </form>
    </Modal>
  )
}
