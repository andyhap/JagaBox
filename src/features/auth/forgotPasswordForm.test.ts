import { describe, expect, test } from 'bun:test'
import { codeError, sanitizeCode, validateCodeRequest } from './forgotPasswordForm'

describe('validateCodeRequest', () => {
  test('accepts a name and a well-formed email', () => {
    expect(validateCodeRequest({ name: 'Hana', email: 'you@example.com' })).toEqual({})
  })

  test('requires a name and a valid email', () => {
    expect(validateCodeRequest({ name: '  ', email: 'not-an-email' })).toEqual({
      name: 'Enter your full name.',
      email: 'Enter a valid email address, like you@example.com.',
    })
  })
})

describe('codeError', () => {
  test('requires exactly six digits', () => {
    expect(codeError('')).toBe('Enter the 6-digit code from your email.')
    expect(codeError('12345')).toBe('The verification code has 6 digits.')
    expect(codeError('123456')).toBeUndefined()
  })
})

describe('sanitizeCode', () => {
  test('strips non-digits and caps at six digits', () => {
    expect(sanitizeCode('12 3-45a6789')).toBe('123456')
  })
})
