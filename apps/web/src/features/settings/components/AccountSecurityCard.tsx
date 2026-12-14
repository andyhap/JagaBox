import { useState } from 'react'
import { CardHeader } from '../../../components/layout/CardHeader'
import { CheckIcon, LockIcon } from '../../../components/ui/icons'
import { errorMessage } from '../../../lib/api/client'
import { useT } from '../../../lib/i18n'
import { signOut } from '../../../lib/session'
import { ChangePasswordModal } from './ChangePasswordModal'

export function AccountSecurityCard() {
  const t = useT()
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [notice, setNotice] = useState('')

  async function handleSignOut() {
    setIsSigningOut(true)
    setNotice('')
    try {
      await signOut()
    } catch (error) {
      setNotice(t('security.stillSignedIn', { error: errorMessage(error, t) }))
      setIsSigningOut(false)
    }
  }

  return (
    <section className="panel settings-card settings-card--security" aria-labelledby="account-security-title">
      <CardHeader
        id="account-security-title"
        Icon={LockIcon}
        title={t('security.title')}
        subtitle={t('security.subtitle')}
      />

      <div className="security-list">
        <div className="card-row security-row">
          <span className="security-row__icon" aria-hidden="true">
            <span className="security-row__dot" />
          </span>
          <div className="security-row__text">
            <h3 className="security-row__title">{t('security.password')}</h3>
            <p className="security-row__description">{t('security.passwordText')}</p>
          </div>
          <button
            type="button"
            className="button button--compact button--secondary security-row__action"
            onClick={() => {
              setNotice('')
              setIsChangingPassword(true)
            }}
          >
            {t('security.changePassword')}
          </button>
        </div>

        <div className="card-row security-row">
          <span className="security-row__icon" aria-hidden="true">
            <CheckIcon className="security-row__check" />
          </span>
          <div className="security-row__text">
            <h3 className="security-row__title">{t('security.session')}</h3>
            <p className="security-row__description">{t('security.sessionText')}</p>
          </div>
          <button
            type="button"
            className="button button--compact button--danger-soft security-row__action"
            onClick={handleSignOut}
            disabled={isSigningOut}
          >
            {t(isSigningOut ? 'common.signingOut' : 'common.signOut')}
          </button>
        </div>
      </div>

      <p className="settings-notice" role="status">
        {notice}
      </p>

      {isChangingPassword && (
        <ChangePasswordModal
          onClose={() => setIsChangingPassword(false)}
          onChanged={() => {
            setIsChangingPassword(false)
            setNotice(t('security.passwordChanged'))
          }}
        />
      )}
    </section>
  )
}
