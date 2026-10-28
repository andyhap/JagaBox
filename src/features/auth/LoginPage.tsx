import { useState } from 'react'
import type { FormEvent } from 'react'
import { EyeIcon, LockIcon, MailIcon } from '../../components/ui/icons'
import { followLink } from '../../lib/router'
import { AuthBrand } from './AuthBrand'
import { validateLogin } from './loginForm'
import type { LoginErrors } from './loginForm'
import './Auth.css'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  // Kept as form state only; what "remember" means depends on the session design (TBD).
  const [rememberMe, setRememberMe] = useState(false)
  const [errors, setErrors] = useState<LoginErrors>({})
  const [notice, setNotice] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateLogin({ email, password })
    setErrors(nextErrors)

    if (nextErrors.email || nextErrors.password) {
      setNotice('')
      const firstInvalid = nextErrors.email ? 'login-email' : 'login-password'
      document.getElementById(firstInvalid)?.focus()
      return
    }

    // No auth API exists yet, so the form never navigates into the dashboard on its own.
    setNotice('Sign-in is not connected yet. Authentication will be available once the backend is ready.')
  }

  return (
    <main className="auth-page">
      <AuthBrand />

      <section className="auth-card" aria-labelledby="login-title">
        <h1 className="auth-card__title" id="login-title">
          Sign in to SmartSafe
        </h1>
        <p className="auth-card__subtitle">Enter your account details to continue to your dashboard.</p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label className="auth-field__label" htmlFor="login-email">
              Email address
            </label>
            <div className={`auth-field__control${errors.email ? ' is-invalid' : ''}`}>
              <MailIcon className="auth-field__icon" />
              <input
                id="login-email"
                className="auth-field__input"
                type="email"
                name="email"
                autoComplete="username"
                placeholder="you@example.com"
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
              Password
            </label>
            <div className={`auth-field__control${errors.password ? ' is-invalid' : ''}`}>
              <LockIcon className="auth-field__icon" />
              <input
                id="login-password"
                className="auth-field__input"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
              />
              <button
                type="button"
                className="auth-field__toggle"
                onClick={() => setShowPassword((shown) => !shown)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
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
              Remember me
            </label>
            <a className="auth-link" href="/forgot-password" onClick={(event) => followLink(event, '/forgot-password')}>
              Forgot password?
            </a>
          </div>

          <button type="submit" className="button button--primary auth-form__submit">
            Sign in
          </button>

          <p className="auth-form__notice" role="status">
            {notice}
          </p>
        </form>
      </section>
    </main>
  )
}
