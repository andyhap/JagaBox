// Set on the redirect after recovery. It carries no secret, only that a reset happened.
export const PASSWORD_RESET_PARAM = 'password-reset'

export type LoginValues = {
  email: string
  password: string
}

export type LoginErrors = Partial<Record<keyof LoginValues, string>>

// A usability check only; the backend remains the authority on credentials.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function emailError(email: string): string | undefined {
  const trimmed = email.trim()
  if (!trimmed) return 'Enter your email address.'
  if (!EMAIL_PATTERN.test(trimmed)) return 'Enter a valid email address, like you@example.com.'
}

export function validateLogin({ email, password }: LoginValues): LoginErrors {
  const errors: LoginErrors = {}

  const emailMessage = emailError(email)
  if (emailMessage) errors.email = emailMessage

  if (!password) errors.password = 'Enter your password.'

  return errors
}
