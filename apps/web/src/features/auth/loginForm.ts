import type { Translate } from '../../lib/i18n'

// Set on the redirect after recovery. It carries no secret, only that a reset happened.
export const PASSWORD_RESET_PARAM = 'password-reset'

export type LoginValues = {
  email: string
  password: string
}

export type LoginErrors = Partial<Record<keyof LoginValues, string>>

// A usability check only; the backend remains the authority on credentials.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function emailError(email: string, t: Translate): string | undefined {
  const trimmed = email.trim()
  if (!trimmed) return t('validation.yourEmail')
  if (!EMAIL_PATTERN.test(trimmed)) return t('validation.emailInvalidExample')
}

export function validateLogin({ email, password }: LoginValues, t: Translate): LoginErrors {
  const errors: LoginErrors = {}

  const emailMessage = emailError(email, t)
  if (emailMessage) errors.email = emailMessage

  if (!password) errors.password = t('validation.password')

  return errors
}
