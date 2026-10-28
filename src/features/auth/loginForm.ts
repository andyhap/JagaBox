export type LoginValues = {
  email: string
  password: string
}

export type LoginErrors = Partial<Record<keyof LoginValues, string>>

// A usability check only; the backend remains the authority on credentials.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateLogin({ email, password }: LoginValues): LoginErrors {
  const errors: LoginErrors = {}
  const trimmedEmail = email.trim()

  if (!trimmedEmail) errors.email = 'Enter your email address.'
  else if (!EMAIL_PATTERN.test(trimmedEmail)) errors.email = 'Enter a valid email address, like you@example.com.'

  if (!password) errors.password = 'Enter your password.'

  return errors
}
