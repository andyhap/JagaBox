import { emailError } from '../auth/loginForm'
import type { Account } from '../../lib/api/endpoints'
import type { Translate } from '../../lib/i18n'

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

export function fullNameError(fullName: string, t: Translate): string | undefined {
  const trimmed = fullName.trim()
  if (!trimmed) return t('validation.fullName')
  if (trimmed.length > MAX_NAME_LENGTH) return t('validation.maxLength', { n: MAX_NAME_LENGTH })
}

export function validateAddAccount({ fullName, email }: AddAccountValues, t: Translate): AddAccountErrors {
  const errors: AddAccountErrors = {}

  const nameMessage = fullNameError(fullName, t)
  if (nameMessage) errors.fullName = nameMessage

  const emailMessage = emailError(email, t)
  if (emailMessage) errors.email = emailMessage

  return errors
}

export type NewPasswordValues = Pick<ChangePasswordValues, 'newPassword' | 'confirmPassword'>

export type NewPasswordErrors = Partial<Record<keyof NewPasswordValues, string>>

export function validateChangePassword(
  { currentPassword, ...newPasswordValues }: ChangePasswordValues,
  t: Translate,
): ChangePasswordErrors {
  const errors: ChangePasswordErrors = validateNewPassword(newPasswordValues, t)
  if (!currentPassword) errors.currentPassword = t('validation.currentPassword')
  return errors
}

export function validateNewPassword({ newPassword, confirmPassword }: NewPasswordValues, t: Translate): NewPasswordErrors {
  const errors: NewPasswordErrors = {}

  if (!newPassword) {
    errors.newPassword = t('validation.newPassword')
  } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = t('validation.minLength', { n: MIN_PASSWORD_LENGTH })
  } else if (newPassword.length > MAX_PASSWORD_LENGTH) {
    errors.newPassword = t('validation.maxLength', { n: MAX_PASSWORD_LENGTH })
  }

  if (!confirmPassword) {
    errors.confirmPassword = t('validation.confirmPassword')
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = t('validation.passwordsMismatch')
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

export function accountStatus(account: Account, t: Translate, now = Date.now()): string {
  if (!account.must_change_password) return t('accounts.status.active')
  const expiresAt = account.temp_password_expires_at
  return expiresAt && new Date(expiresAt).getTime() > now
    ? t('accounts.status.awaiting')
    : t('accounts.status.expired')
}

// Array.from keeps a character outside the basic plane in one piece.
export function nameInitial(fullName: string): string {
  return Array.from(fullName.trim())[0]?.toUpperCase() ?? '?'
}
