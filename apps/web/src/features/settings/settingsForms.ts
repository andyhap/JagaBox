import { emailError } from '../auth/loginForm'
import type { Account } from '../../lib/api/endpoints'

// Usability checks only; the backend remains the authority on every value.
// These limits match apps/api/src/lib/accounts.ts and apps/api/src/lib/password.ts.
export const MAX_NAME_LENGTH = 100
export const MIN_PASSWORD_LENGTH = 12
export const MAX_PASSWORD_LENGTH = 128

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
  const trimmed = fullName.trim()
  if (!trimmed) return 'Enter a full name.'
  if (trimmed.length > MAX_NAME_LENGTH) return `Use at most ${MAX_NAME_LENGTH} characters.`
}

export function validateAddAccount({ fullName, email }: AddAccountValues): AddAccountErrors {
  const errors: AddAccountErrors = {}

  const nameMessage = fullNameError(fullName)
  if (nameMessage) errors.fullName = nameMessage

  const emailMessage = emailError(email)
  if (emailMessage) errors.email = emailMessage

  return errors
}

export type NewPasswordValues = Pick<ChangePasswordValues, 'newPassword' | 'confirmPassword'>

export type NewPasswordErrors = Partial<Record<keyof NewPasswordValues, string>>

export function validateChangePassword({
  currentPassword,
  ...newPasswordValues
}: ChangePasswordValues): ChangePasswordErrors {
  const errors: ChangePasswordErrors = validateNewPassword(newPasswordValues)
  if (!currentPassword) errors.currentPassword = 'Enter your current password.'
  return errors
}

export function validateNewPassword({ newPassword, confirmPassword }: NewPasswordValues): NewPasswordErrors {
  const errors: NewPasswordErrors = {}

  if (!newPassword) {
    errors.newPassword = 'Enter a new password.'
  } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  } else if (newPassword.length > MAX_PASSWORD_LENGTH) {
    errors.newPassword = `Use at most ${MAX_PASSWORD_LENGTH} characters.`
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm your new password.'
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = 'The passwords do not match.'
  }

  return errors
}

export function changePasswordErrorsFromServer(fields: Record<string, string>): ChangePasswordErrors {
  const errors: ChangePasswordErrors = {}
  if (fields.current_password) errors.currentPassword = fields.current_password
  if (fields.new_password) errors.newPassword = fields.new_password
  if (fields.confirm_password) errors.confirmPassword = fields.confirm_password
  return errors
}

export function addAccountErrorsFromServer(fields: Record<string, string>): AddAccountErrors {
  const errors: AddAccountErrors = {}
  if (fields.name) errors.fullName = fields.name
  if (fields.email) errors.email = fields.email
  return errors
}

export function accountStatus(account: Account, now = Date.now()): string {
  if (!account.must_change_password) return 'Active'
  const expiresAt = account.temp_password_expires_at
  return expiresAt && new Date(expiresAt).getTime() > now ? 'Awaiting first sign-in' : 'Temporary password expired'
}

// Array.from keeps a character outside the basic plane in one piece.
export function nameInitial(fullName: string): string {
  return Array.from(fullName.trim())[0]?.toUpperCase() ?? '?'
}
