import { useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeftIcon, CodeIcon, MailIcon, UserIcon } from '../../components/ui/icons'
import { followLink } from '../../lib/router'
import { AuthBrand } from './AuthBrand'
import { CODE_LENGTH, codeError, sanitizeCode, validateCodeRequest } from './forgotPasswordForm'
import './Auth.css'

type FieldErrors = Partial<Record<'name' | 'email' | 'code', string>>

export function ForgotPasswordPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  // The code lives only in component state: never logged and never put in the URL.
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [notice, setNotice] = useState('')

  // Each action reports only the fields it uses, so stale errors from the other action are dropped.
  function handleSendCode() {
    const nextErrors = validateCodeRequest({ name, email })
    setErrors(nextErrors)

    if (nextErrors.name || nextErrors.email) {
      setNotice('')
      document.getElementById(nextErrors.name ? 'recovery-name' : 'recovery-email')?.focus()
      return
    }

    // No email/OTP backend exists yet; say so rather than claim a code was sent.
    setNotice('Sending verification codes is not connected yet. No email was sent.')
  }

  function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = codeError(code)
    setErrors(message ? { code: message } : {})

    if (message) {
      setNotice('')
      document.getElementById('recovery-code')?.focus()
      return
    }

    setNotice('Code verification is not connected yet. Your password has not been changed.')
  }

  const codeDescribedBy = errors.code ? 'recovery-code-help recovery-code-error' : 'recovery-code-help'

  return (
    <main className="auth-page">
      <AuthBrand />

      <section className="auth-card auth-card--recovery" aria-labelledby="recovery-title">
        <span className="auth-card__logo" aria-hidden="true">
          S
        </span>
        <p className="auth-card__eyebrow">Account recovery</p>
        <h1 className="auth-card__title" id="recovery-title">
          Forgot password?
        </h1>
        <p className="auth-card__subtitle">
          Enter your name and registered email. We’ll send a verification code to your inbox.
        </p>

        <form className="auth-form" onSubmit={handleVerify} noValidate>
          <div className="auth-field">
            <label className="auth-field__label" htmlFor="recovery-name">
              Full name
            </label>
            <div className={`auth-field__control${errors.name ? ' is-invalid' : ''}`}>
              <UserIcon className="auth-field__icon" />
              <input
                id="recovery-name"
                className="auth-field__input"
                type="text"
                name="name"
                autoComplete="name"
                placeholder="Your full name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? 'recovery-name-error' : undefined}
              />
            </div>
            {errors.name && (
              <p className="auth-field__error" id="recovery-name-error">
                {errors.name}
              </p>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-field__label" htmlFor="recovery-email">
              Email address
            </label>
            <div className={`auth-field__control${errors.email ? ' is-invalid' : ''}`}>
              <MailIcon className="auth-field__icon" />
              <input
                id="recovery-email"
                className="auth-field__input"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? 'recovery-email-error' : undefined}
              />
            </div>
            {errors.email && (
              <p className="auth-field__error" id="recovery-email-error">
                {errors.email}
              </p>
            )}
          </div>

          <div className="auth-field">
            <label className="auth-field__label" htmlFor="recovery-code">
              Verification code
            </label>
            <div className={`auth-field__control recovery-code${errors.code ? ' is-invalid' : ''}`}>
              <CodeIcon className="auth-field__icon" />
              <input
                id="recovery-code"
                className="auth-field__input"
                type="text"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={CODE_LENGTH}
                placeholder="Enter the 6-digit code"
                value={code}
                onChange={(event) => setCode(sanitizeCode(event.target.value))}
                aria-invalid={errors.code ? true : undefined}
                aria-describedby={codeDescribedBy}
              />
              <button type="button" className="button button--primary recovery-code__send" onClick={handleSendCode}>
                Send verification code
              </button>
            </div>
            <p className="recovery-code__help" id="recovery-code-help">
              Check your email, then enter the code here.
            </p>
            {errors.code && (
              <p className="auth-field__error" id="recovery-code-error">
                {errors.code}
              </p>
            )}
          </div>

          <button type="submit" className="button button--primary auth-form__submit">
            Verify code
          </button>

          <p className="auth-form__notice" role="status">
            {notice}
          </p>
        </form>

        <a className="auth-link recovery-back" href="/login" onClick={(event) => followLink(event, '/login')}>
          <ArrowLeftIcon className="auth-link__icon" />
          Back to sign in
        </a>

        <p className="recovery-note">Verification and password recovery will be connected to the backend.</p>
      </section>

      <p className="auth-page__footer">SmartSafe · Account recovery</p>
    </main>
  )
}
