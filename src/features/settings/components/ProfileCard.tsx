import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '../../../lib/api/client'
import { saveProfileName } from '../../../lib/api/endpoints'
import type { SessionUser } from '../../../lib/api/endpoints'
import { updateCurrentUser } from '../../../lib/session'
import { fullNameError, nameInitial } from '../settingsForms'
import { SettingsField } from './SettingsField'

type ProfileCardProps = {
  user: SessionUser
  canEdit: boolean
}

export function ProfileCard({ user, canEdit }: ProfileCardProps) {
  const [fullName, setFullName] = useState(user.name)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const isDirty = fullName.trim() !== user.name

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = fullNameError(fullName)
    setError(message)
    setNotice('')

    if (message) {
      document.getElementById('profile-full-name')?.focus()
      return
    }

    setIsSaving(true)
    try {
      const { name } = await saveProfileName(fullName)
      updateCurrentUser({ name })
      setFullName(name)
      setNotice('Profile saved.')
    } catch (requestError) {
      setNotice(`Not saved. ${errorMessage(requestError)}`)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="panel settings-card settings-card--profile" onSubmit={handleSubmit} noValidate>
      <div className="settings-card__header">
        <div>
          <h2 className="panel__title">Profile information</h2>
          <p className="panel__subtitle">Update the information associated with your SmartSafe account.</p>
        </div>
        {canEdit && (
          <button
            type="submit"
            className="button button--primary settings-card__action"
            disabled={!isDirty || isSaving}
          >
            {isSaving ? 'Saving…' : 'Save profile'}
          </button>
        )}
      </div>

      <div className="profile-grid">
        <div className="profile-identity">
          <span className="settings-avatar settings-avatar--large" aria-hidden="true">
            {nameInitial(fullName)}
          </span>
          <div className="profile-identity__text">
            <p className="profile-identity__name">{fullName.trim() || user.name}</p>
            <p className="profile-identity__meta">Current account · {user.role === 'master' ? 'Master' : 'Member'}</p>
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

        <SettingsField id="profile-email" label="Email address" type="email" value={user.email} helper="Read-only" readOnly />
      </div>

      <p className="settings-notice" role="status">
        {notice}
      </p>
    </form>
  )
}
