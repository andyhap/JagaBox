import { describe, expect, test } from 'bun:test'
import { codeError, sanitizeCode, validateCodeRequest, validateVerification } from './forgotPasswordForm'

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

describe('validateVerification', () => {
  test('needs the email as well as the code', () => {
    expect(validateVerification({ email: 'you@example.com', code: '123456' })).toEqual({})
    expect(validateVerification({ email: '', code: '123456' }).email).toBe('Enter your email address.')
    expect(validateVerification({ email: 'you@example.com', code: '1' }).code).toBe('The verification code has 6 digits.')
  })
})

describe('sanitizeCode', () => {
  test('strips non-digits and caps at six digits', () => {
    expect(sanitizeCode('12 3-45a6789')).toBe('123456')
  })
})
