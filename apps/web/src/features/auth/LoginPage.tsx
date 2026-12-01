import { useState } from 'react'
import type { FormEvent } from 'react'
import { EyeIcon, LockIcon, MailIcon } from '../../components/ui/icons'
import { errorMessage } from '../../lib/api/client'
import { useT } from '../../lib/i18n'
import { followLink } from '../../lib/router'
import { completePasswordChange, signIn, signOut, useSession } from '../../lib/session'
import { ChangePasswordModal } from '../settings/components/ChangePasswordModal'
import { AuthBrand } from './AuthBrand'
import { PASSWORD_RESET_PARAM, validateLogin } from './loginForm'
import type { LoginErrors } from './loginForm'
import './Auth.css'

export function LoginPage() {
  const t = useT()
  const session = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [errors, setErrors] = useState<LoginErrors>({})
  // The reset notice is drawn from the dictionary, so it follows a language switch.
  const [showResetNotice, setShowResetNotice] = useState(() =>
    new URLSearchParams(window.location.search).has(PASSWORD_RESET_PARAM),
  )
  const [notice, setNotice] = useState('')
  const [isSigningIn, setIsSigningIn] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateLogin({ email, password }, t)
    setErrors(nextErrors)
    setNotice('')
    setShowResetNotice(false)

    if (nextErrors.email || nextErrors.password) {
      const firstInvalid = nextErrors.email ? 'login-email' : 'login-password'
      document.getElementById(firstInvalid)?.focus()
      return
    }

    setIsSigningIn(true)
    try {
      await signIn({ email, password, remember_me: rememberMe })
      setPassword('')
    } catch (error) {
      setNotice(errorMessage(error, t))
    } finally {
      setIsSigningIn(false)
    }
  }

  return (
    <main className="auth-page">
      <AuthBrand />

      <section className="auth-card" aria-labelledby="login-title">
        <h1 className="auth-card__title" id="login-title">
          {t('login.title')}
        </h1>
        <p className="auth-card__subtitle">{t('login.subtitle')}</p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label className="auth-field__label" htmlFor="login-email">
              {t('login.email')}
            </label>
            <div className={`auth-field__control${errors.email ? ' is-invalid' : ''}`}>
              <MailIcon className="auth-field__icon" />
              <input
                id="login-email"
                className="auth-field__input"
                type="email"
                name="email"
                autoComplete="username"
                placeholder={t('common.emailPlaceholder')}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? 'login-email-error' : undefined}
              />
            </div>
            {errors.email && (
              <p className="auth-field__error" id="login-email-error">
                {errors.email}
              </p>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-field__label" htmlFor="login-password">
              {t('login.password')}
            </label>
            <div className={`auth-field__control${errors.password ? ' is-invalid' : ''}`}>
              <LockIcon className="auth-field__icon" />
              <input
                id="login-password"
                className="auth-field__input"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder={t('login.passwordPlaceholder')}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
              />
              <button
                type="button"
                className="auth-field__toggle"
                onClick={() => setShowPassword((shown) => !shown)}
                aria-label={t(showPassword ? 'common.hidePassword' : 'common.showPassword')}
                aria-pressed={showPassword}
                aria-controls="login-password"
              >
                <EyeIcon className="auth-field__toggle-icon" crossed={showPassword} />
              </button>
            </div>
            {errors.password && (
              <p className="auth-field__error" id="login-password-error">
                {errors.password}
              </p>
            )}
          </div>

          <div className="login-form__options">
            <label className="login-checkbox">
              <input
                className="login-checkbox__input"
                type="checkbox"
                name="remember"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
              />
              <span className="login-checkbox__box" aria-hidden="true" />
              {t('login.remember')}
            </label>
            <a className="auth-link" href="/forgot-password" onClick={(event) => followLink(event, '/forgot-password')}>
              {t('login.forgot')}
            </a>
          </div>

          <button type="submit" className="button button--primary auth-form__submit" disabled={isSigningIn}>
            {t(isSigningIn ? 'login.signingIn' : 'login.signIn')}
          </button>

          <p className="auth-form__notice" role="status">
            {showResetNotice ? t('login.passwordReset') : notice}
          </p>
        </form>
      </section>

      {session.status === 'signed-in' && session.mustChangePassword && (
        <ChangePasswordModal required onClose={signOut} onChanged={completePasswordChange} />
      )}
    </main>
  )
}
