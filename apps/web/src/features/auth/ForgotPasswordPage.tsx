import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowLeftIcon, CodeIcon, MailIcon, UserIcon } from '../../components/ui/icons'
import { ApiRequestError, errorMessage, fieldErrors } from '../../lib/api/client'
import { requestRecoveryCode, verifyRecoveryCode } from '../../lib/api/endpoints'
import { useT } from '../../lib/i18n'
import { followLink, redirect } from '../../lib/router'
import { AuthBrand } from './AuthBrand'
import { CODE_LENGTH, sanitizeCode, validateCodeRequest, validateVerification } from './forgotPasswordForm'
import { PASSWORD_RESET_PARAM } from './loginForm'
import { NewPasswordModal } from './NewPasswordModal'
import { BrandLogo } from '../../components/ui/BrandLogo'
import './Auth.css'

type FieldErrors = Partial<Record<'name' | 'email' | 'code', string>>

export function ForgotPasswordPage() {
  const t = useT()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  // The code and grant live only in component state: never logged, stored, or put in the URL.
  const [code, setCode] = useState('')
  const [recoveryGrant, setRecoveryGrant] = useState<string | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [notice, setNotice] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((seconds) => seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  function showFieldError(nextErrors: FieldErrors) {
    setErrors(nextErrors)
    const field = nextErrors.name ? 'name' : nextErrors.email ? 'email' : nextErrors.code ? 'code' : undefined
    if (field) document.getElementById(`recovery-${field}`)?.focus()
    return field !== undefined
  }

  // Each action reports only the fields it uses, so stale errors from the other action are dropped.
  async function handleSendCode() {
    setNotice('')
    if (showFieldError(validateCodeRequest({ name, email }, t))) return

    setIsSending(true)
    try {
      const { resend_after_seconds } = await requestRecoveryCode({ name, email })
      setCooldown(resend_after_seconds)
      // The same words for every outcome, so the page never reveals a registered email.
      setNotice(t('forgot.codeSent'))
    } catch (error) {
      if (error instanceof ApiRequestError && error.retryAfterSeconds) setCooldown(error.retryAfterSeconds)
      const fields = fieldErrors(error, t)
      if (!showFieldError({ name: fields.name, email: fields.email })) setNotice(errorMessage(error, t))
    } finally {
      setIsSending(false)
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (showFieldError(validateVerification({ email, code }, t))) return

    setIsVerifying(true)
    try {
      const { recovery_grant } = await verifyRecoveryCode({ email, code })
      setRecoveryGrant(recovery_grant)
    } catch (error) {
      const fields = fieldErrors(error, t)
      if (!showFieldError({ code: fields.code })) setNotice(errorMessage(error, t))
    } finally {
      setIsVerifying(false)
    }
  }

  function leaveNewPasswordStep() {
    setRecoveryGrant(null)
    setCode('')
  }

  const sendLabel = isSending
    ? t('forgot.sending')
    : cooldown > 0
      ? t('forgot.resendIn', { n: cooldown })
      : t('forgot.send')
  const codeDescribedBy = errors.code ? 'recovery-code-help recovery-code-error' : 'recovery-code-help'

  return (
    <main className="auth-page">
      <AuthBrand />

      <section className="auth-card auth-card--recovery" aria-labelledby="recovery-title">
        <BrandLogo className="auth-card__logo" />
        <p className="auth-card__eyebrow">{t('forgot.eyebrow')}</p>
        <h1 className="auth-card__title" id="recovery-title">
          {t('forgot.title')}
        </h1>
        <p className="auth-card__subtitle">{t('forgot.subtitle')}</p>

        <form className="auth-form" onSubmit={handleVerify} noValidate>
          <div className="auth-field">
            <label className="auth-field__label" htmlFor="recovery-name">
              {t('forgot.fullName')}
            </label>
            <div className={`auth-field__control${errors.name ? ' is-invalid' : ''}`}>
              <UserIcon className="auth-field__icon" />
              <input
                id="recovery-name"
                className="auth-field__input"
                type="text"
                name="name"
                autoComplete="name"
                placeholder={t('forgot.fullNamePlaceholder')}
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
              {t('forgot.email')}
            </label>
            <div className={`auth-field__control${errors.email ? ' is-invalid' : ''}`}>
              <MailIcon className="auth-field__icon" />
              <input
                id="recovery-email"
                className="auth-field__input"
                type="email"
                name="email"
                autoComplete="email"
                placeholder={t('common.emailPlaceholder')}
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
              {t('forgot.code')}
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
                placeholder={t('forgot.codePlaceholder', { n: CODE_LENGTH })}
                value={code}
                onChange={(event) => setCode(sanitizeCode(event.target.value))}
                aria-invalid={errors.code ? true : undefined}
                aria-describedby={codeDescribedBy}
              />
              <button
                type="button"
                className="button button--primary recovery-code__send"
                onClick={handleSendCode}
                disabled={isSending || cooldown > 0}
              >
                {sendLabel}
              </button>
            </div>
            <p className="recovery-code__help" id="recovery-code-help">
              {t('forgot.codeHelp')}
            </p>
            {errors.code && (
              <p className="auth-field__error" id="recovery-code-error">
                {errors.code}
              </p>
            )}
          </div>

          <button type="submit" className="button button--primary auth-form__submit" disabled={isVerifying}>
            {t(isVerifying ? 'forgot.verifying' : 'forgot.verify')}
          </button>

          <p className="auth-form__notice" role="status">
            {notice}
          </p>
        </form>

        <a className="auth-link recovery-back" href="/login" onClick={(event) => followLink(event, '/login')}>
          <ArrowLeftIcon className="auth-link__icon" />
          {t('forgot.back')}
        </a>

        <p className="recovery-note">{t('forgot.tempNote')}</p>
      </section>

      <p className="auth-page__footer">{t('forgot.footer')}</p>

      {recoveryGrant && (
        <NewPasswordModal
          recoveryGrant={recoveryGrant}
          onCancel={leaveNewPasswordStep}
          onDone={() => redirect(`/login?${PASSWORD_RESET_PARAM}=1`)}
        />
      )}
    </main>
  )
}
