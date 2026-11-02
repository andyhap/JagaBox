import { useState } from 'react'
import { CheckIcon } from '../../../components/ui/icons'
import { errorMessage } from '../../../lib/api/client'
import { signOut } from '../../../lib/session'
import { ChangePasswordModal } from './ChangePasswordModal'

export function AccountSecurityCard() {
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [notice, setNotice] = useState('')

  async function handleSignOut() {
    setIsSigningOut(true)
    setNotice('')
    try {
      await signOut()
    } catch (error) {
      setNotice(`You are still signed in. ${errorMessage(error)}`)
      setIsSigningOut(false)
    }
  }

  return (
    <section className="panel settings-card settings-card--security" aria-labelledby="account-security-title">
      <h2 className="panel__title" id="account-security-title">
        Account security
      </h2>
      <p className="panel__subtitle">Password and sign-in security for this account.</p>

      <div className="security-list">
        <div className="security-row">
          <span className="security-row__icon" aria-hidden="true">
            <span className="security-row__dot" />
          </span>
          <div className="security-row__text">
            <h3 className="security-row__title">Password</h3>
            <p className="security-row__description">Change the password used to sign in to SmartSafe.</p>
          </div>
          <button
            type="button"
            className="button button--secondary security-row__action"
            onClick={() => {
              setNotice('')
              setIsChangingPassword(true)
            }}
          >
            Change password
          </button>
        </div>

        <div className="security-row">
          <span className="security-row__icon" aria-hidden="true">
            <CheckIcon className="security-row__check" />
          </span>
          <div className="security-row__text">
            <h3 className="security-row__title">Current session</h3>
            <p className="security-row__description">
              Signed in on this device · session details are provided by the backend.
            </p>
          </div>
          <button
            type="button"
            className="button button--danger security-row__action"
            onClick={handleSignOut}
            disabled={isSigningOut}
          >
            {isSigningOut ? 'Signing out…' : 'Sign out'}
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
            setNotice('Password changed. Other devices were signed out.')
          }}
        />
      )}
    </section>
  )
}
