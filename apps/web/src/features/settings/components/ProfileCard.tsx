import { useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '../../../lib/api/client'
import { saveProfileName } from '../../../lib/api/endpoints'
import type { SessionUser } from '../../../lib/api/endpoints'
import { useT } from '../../../lib/i18n'
import { updateCurrentUser } from '../../../lib/session'
import { fullNameError, nameInitial } from '../settingsForms'
import { SettingsField } from './SettingsField'

type ProfileCardProps = {
  user: SessionUser
  canEdit: boolean
}

export function ProfileCard({ user, canEdit }: ProfileCardProps) {
  const t = useT()
  const [fullName, setFullName] = useState(user.name)
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const isDirty = fullName.trim() !== user.name

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = fullNameError(fullName, t)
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
      setNotice(t('profile.saved'))
    } catch (requestError) {
      setNotice(t('profile.notSaved', { error: errorMessage(requestError, t) }))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="panel settings-card settings-card--profile" onSubmit={handleSubmit} noValidate>
      <div className="settings-card__header">
        <div>
          <h2 className="panel__title">{t('profile.title')}</h2>
          <p className="panel__subtitle">{t('profile.subtitle')}</p>
        </div>
        {canEdit && (
          <button
            type="submit"
            className="button button--primary settings-card__action"
            disabled={!isDirty || isSaving}
          >
            {isSaving ? t('common.saving') : t('profile.save')}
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
            <p className="profile-identity__meta">
              {t('profile.currentAccount', { role: t(user.role === 'master' ? 'common.master' : 'common.member') })}
            </p>
          </div>
        </div>

        <SettingsField
          id="profile-full-name"
          label={t('profile.fullName')}
          name="name"
          autoComplete="name"
          value={fullName}
          onChange={(value) => {
            setFullName(value)
            setNotice('')
          }}
          helper={t('profile.displayName')}
          error={error}
          readOnly={!canEdit}
        />

        <SettingsField
          id="profile-email"
          label={t('profile.email')}
          type="email"
          value={user.email}
          helper={t('profile.readOnly')}
          readOnly
        />
      </div>

      <p className="settings-notice" role="status">
        {notice}
      </p>
    </form>
  )
}
