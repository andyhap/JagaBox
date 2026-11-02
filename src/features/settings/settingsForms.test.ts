import { describe, expect, test } from 'bun:test'
import type { Account } from '../../lib/api/endpoints'
import {
  accountStatus,
  addAccountErrorsFromServer,
  changePasswordErrorsFromServer,
  fullNameError,
  nameInitial,
  validateAddAccount,
  validateChangePassword,
  validateNewPassword,
} from './settingsForms'

describe('fullNameError', () => {
  test('rejects an empty or whitespace-only name', () => {
    expect(fullNameError('   ')).toBe('Enter a full name.')
  })

  test('uses the backend limit of 100 characters after trimming', () => {
    expect(fullNameError(` ${'a'.repeat(100)} `)).toBeUndefined()
    expect(fullNameError('a'.repeat(101))).toBe('Use at most 100 characters.')
  })

  test('accepts a name with surrounding spaces', () => {
    expect(fullNameError('  Hikmal ')).toBeUndefined()
  })
})

describe('validateAddAccount', () => {
  test('accepts a name and a well-formed email', () => {
    expect(validateAddAccount({ fullName: 'Operator', email: 'operator@example.com' })).toEqual({})
  })

  test('requires both fields', () => {
    expect(validateAddAccount({ fullName: '', email: '' })).toEqual({
      fullName: 'Enter a full name.',
      email: 'Enter your email address.',
    })
  })
})

describe('validateChangePassword', () => {
  const valid = {
    currentPassword: 'old-password',
    newPassword: '123456789012',
    confirmPassword: '123456789012',
  }

  test('accepts a 12-character password with a matching confirmation', () => {
    expect(validateChangePassword(valid)).toEqual({})
  })

  test('rejects a new password shorter than 12 characters', () => {
    expect(
      validateChangePassword({ ...valid, newPassword: '12345678901', confirmPassword: '12345678901' }).newPassword,
    ).toBe('Use at least 12 characters.')
  })

  test('uses the backend limit of 128 characters', () => {
    const atLimit = 'a'.repeat(128)
    const overLimit = 'a'.repeat(129)
    expect(validateChangePassword({ ...valid, newPassword: atLimit, confirmPassword: atLimit })).toEqual({})
    expect(validateChangePassword({ ...valid, newPassword: overLimit, confirmPassword: overLimit }).newPassword).toBe(
      'Use at most 128 characters.',
    )
  })

  test('rejects a confirmation that differs from the new password', () => {
    expect(validateChangePassword({ ...valid, confirmPassword: '123456789013' }).confirmPassword).toBe(
      'The passwords do not match.',
    )
  })

  test('requires every field', () => {
    expect(validateChangePassword({ currentPassword: '', newPassword: '', confirmPassword: '' })).toEqual({
      currentPassword: 'Enter your current password.',
      newPassword: 'Enter a new password.',
      confirmPassword: 'Confirm your new password.',
    })
  })
})

describe('validateNewPassword', () => {
  test('applies the same rules without a current password', () => {
    expect(validateNewPassword({ newPassword: '123456789012', confirmPassword: '123456789012' })).toEqual({})
    expect(validateNewPassword({ newPassword: 'short', confirmPassword: 'other' })).toEqual({
      newPassword: 'Use at least 12 characters.',
      confirmPassword: 'The passwords do not match.',
    })
  })
})

describe('server field errors', () => {
  test('map API field names to form fields', () => {
    expect(changePasswordErrorsFromServer({ current_password: 'Wrong.', new_password: 'Short.' })).toEqual({
      currentPassword: 'Wrong.',
      newPassword: 'Short.',
    })
    expect(addAccountErrorsFromServer({ email: 'In use.' })).toEqual({ email: 'In use.' })
  })

  test('ignore fields the form does not have', () => {
    expect(addAccountErrorsFromServer({ other: 'Ignored.' })).toEqual({})
  })
})

describe('accountStatus', () => {
  const now = Date.parse('2026-11-02T12:00:00Z')
  const account: Account = {
    id: '1',
    name: 'Operator',
    email: 'operator@example.com',
    role: 'member',
    must_change_password: true,
    temp_password_expires_at: '2026-11-03T12:00:00Z',
    created_at: '2026-11-02T12:00:00Z',
  }

  test('reports each stage of a temporary password', () => {
    expect(accountStatus(account, now)).toBe('Awaiting first sign-in')
    expect(accountStatus({ ...account, temp_password_expires_at: '2026-11-02T11:00:00Z' }, now)).toBe(
      'Temporary password expired',
    )
    expect(accountStatus({ ...account, must_change_password: false, temp_password_expires_at: null }, now)).toBe(
      'Active',
    )
  })
})

describe('nameInitial', () => {
  test('uses the first letter in upper case', () => {
    expect(nameInitial('  hikmal')).toBe('H')
  })

  test('falls back when the name is empty', () => {
    expect(nameInitial('   ')).toBe('?')
  })
})
