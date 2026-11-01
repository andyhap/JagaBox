import { emailError } from '../auth/loginForm'

// Usability checks only; the backend remains the authority on every value.
export const MIN_PASSWORD_LENGTH = 12

export type AddAccountValues = {
  fullName: string
  email: string
}

export type AddAccountErrors = Partial<Record<keyof AddAccountValues, string>>

export type ChangePasswordValues = {
  currentPassword: string
  newPassword: string
  confirmPassword: string
}

export type ChangePasswordErrors = Partial<Record<keyof ChangePasswordValues, string>>

export function fullNameError(fullName: string): string | undefined {
  if (!fullName.trim()) return 'Enter a full name.'
}

export function validateAddAccount({ fullName, email }: AddAccountValues): AddAccountErrors {
  const errors: AddAccountErrors = {}

  const nameMessage = fullNameError(fullName)
  if (nameMessage) errors.fullName = nameMessage

  const emailMessage = emailError(email)
  if (emailMessage) errors.email = emailMessage

  return errors
}

export function validateChangePassword({
  currentPassword,
  newPassword,
  confirmPassword,
}: ChangePasswordValues): ChangePasswordErrors {
  const errors: ChangePasswordErrors = {}

  if (!currentPassword) errors.currentPassword = 'Enter your current password.'

  if (!newPassword) {
    errors.newPassword = 'Enter a new password.'
  } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm your new password.'
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = 'The passwords do not match.'
  }

  return errors
}

// Array.from keeps a character outside the basic plane in one piece.
export function nameInitial(fullName: string): string {
  return Array.from(fullName.trim())[0]?.toUpperCase() ?? '?'
}
