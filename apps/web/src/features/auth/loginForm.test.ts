import { describe, expect, test } from 'bun:test'
import { validateLogin } from './loginForm'

describe('validateLogin', () => {
  test('accepts a well-formed email and any non-empty password', () => {
    expect(validateLogin({ email: ' you@example.com ', password: ' ' })).toEqual({})
  })

  test('requires both fields', () => {
    expect(validateLogin({ email: '  ', password: '' })).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    })
  })

  test('rejects a malformed email', () => {
    expect(validateLogin({ email: 'you@example', password: 'secret' }).email).toBe(
      'Enter a valid email address, like you@example.com.',
    )
  })
})
