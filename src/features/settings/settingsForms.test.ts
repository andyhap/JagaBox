import { describe, expect, test } from 'bun:test'
import { fullNameError, nameInitial, validateAddAccount, validateChangePassword } from './settingsForms'

describe('fullNameError', () => {
  test('rejects an empty or whitespace-only name', () => {
    expect(fullNameError('   ')).toBe('Enter a full name.')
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

describe('nameInitial', () => {
  test('uses the first letter in upper case', () => {
    expect(nameInitial('  hikmal')).toBe('H')
  })

  test('falls back when the name is empty', () => {
    expect(nameInitial('   ')).toBe('?')
  })
})
