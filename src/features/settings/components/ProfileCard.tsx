import { useState } from 'react'
import type { FormEvent } from 'react'
import type { DemoAccount } from '../demoData'
import { fullNameError, nameInitial } from '../settingsForms'
import { SettingsField } from './SettingsField'

type ProfileCardProps = {
  account: DemoAccount
  canEdit: boolean
}

export function ProfileCard({ account, canEdit }: ProfileCardProps) {
  const [fullName, setFullName] = useState(account.fullName)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState('')

  const isDirty = fullName.trim() !== account.fullName

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = fullNameError(fullName)
    setError(message)

    if (message) {
      setNotice('')
      document.getElementById('profile-full-name')?.focus()
      return
    }

    // No profile API exists yet, so the edit stays in the form and is never reported as saved.
    setNotice('Not saved. Profile changes will be available once the backend is ready.')
  }

  return (
    <form className="panel settings-card settings-card--profile" onSubmit={handleSubmit} noValidate>
      <div className="settings-card__header">
        <div>
          <h2 className="panel__title">Profile information</h2>
          <p className="panel__subtitle">Update the information associated with your SmartSafe account.</p>
        </div>
        {canEdit && (
          <button type="submit" className="button button--primary settings-card__action" disabled={!isDirty}>
            Save profile
          </button>
        )}
      </div>

      <div className="profile-grid">
        <div className="profile-identity">
          <span className="settings-avatar settings-avatar--large" aria-hidden="true">
            {nameInitial(fullName)}
          </span>
          <div className="profile-identity__text">
            <p className="profile-identity__name">{fullName.trim() || account.fullName}</p>
            <p className="profile-identity__meta">Current account · sample profile</p>
          </div>
        </div>

        <SettingsField
          id="profile-full-name"
          label="Full name"
          name="name"
          autoComplete="name"
          value={fullName}
          onChange={(value) => {
            setFullName(value)
            setNotice('')
          }}
          helper="Display name"
          error={error}
          readOnly={!canEdit}
        />

        <SettingsField
          id="profile-email"
          label="Email address"
          type="email"
          value={account.email}
          helper="Read-only · sample placeholder"
          readOnly
        />
      </div>

      <p className="settings-notice" role="status">
        {notice}
      </p>
    </form>
  )
}
