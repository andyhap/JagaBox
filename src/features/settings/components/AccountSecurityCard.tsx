import { useState } from 'react'
import { CheckIcon } from '../../../components/ui/icons'
import { ChangePasswordModal } from './ChangePasswordModal'

export function AccountSecurityCard() {
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [notice, setNotice] = useState('')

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
            onClick={() => setIsChangingPassword(true)}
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
            // No session exists yet, and clearing client state alone would not be a real sign-out.
            onClick={() => setNotice('Sign-out is not connected yet. It will be available once the backend is ready.')}
          >
            Sign out
          </button>
        </div>
      </div>

      <p className="settings-notice" role="status">
        {notice}
      </p>

      {isChangingPassword && <ChangePasswordModal onClose={() => setIsChangingPassword(false)} />}
    </section>
  )
}
