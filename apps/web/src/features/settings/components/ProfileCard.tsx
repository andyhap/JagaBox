import { useState } from 'react'
import type { FormEvent } from 'react'
import { CardHeader } from '../../../components/layout/CardHeader'
import { UserIcon } from '../../../components/ui/icons'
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

  // Beside the title on wider screens; phones show it under the fields instead (Settings.css).
  const saveButton = canEdit && (
    <button type="submit" className="button button--primary settings-card__action" disabled={!isDirty || isSaving}>
      {isSaving ? t('common.saving') : t('profile.save')}
    </button>
  )

  return (
    <form
      className="panel settings-card settings-card--profile"
      aria-labelledby="profile-title"
      onSubmit={handleSubmit}
      noValidate
    >
      <CardHeader
        id="profile-title"
        Icon={UserIcon}
        title={t('profile.title')}
        subtitle={t('profile.subtitle')}
        aside={saveButton}
      />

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

      {saveButton && <div className="settings-card__footer">{saveButton}</div>}

      <p className="settings-notice" role="status">
        {notice}
      </p>
    </form>
  )
}
