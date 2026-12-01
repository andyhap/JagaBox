import { describe, expect, test } from 'bun:test'
import { translators } from '../../lib/i18n/translate'
import { validateLogin } from './loginForm'

const { en, id } = translators

describe('validateLogin', () => {
  test('accepts a well-formed email and any non-empty password', () => {
    expect(validateLogin({ email: ' you@example.com ', password: ' ' }, en)).toEqual({})
  })

  test('requires both fields', () => {
    expect(validateLogin({ email: '  ', password: '' }, en)).toEqual({
      email: 'Enter your email address.',
      password: 'Enter your password.',
    })
  })

  test('words the messages in Indonesian', () => {
    expect(validateLogin({ email: '  ', password: '' }, id)).toEqual({
      email: 'Masukkan alamat email Anda.',
      password: 'Masukkan kata sandi Anda.',
    })
  })

  test('rejects a malformed email', () => {
    expect(validateLogin({ email: 'you@example', password: 'secret' }, en).email).toBe(
      'Enter a valid email address, like you@example.com.',
    )
  })
})
