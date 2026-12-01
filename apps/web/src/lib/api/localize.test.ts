import { describe, expect, test } from 'bun:test'
import { translators } from '../i18n/translate'
import { ApiRequestError, errorMessage, fieldErrors } from './client'
import { localizeApiError, localizeFieldMessage } from './localize'

const { en, id } = translators

describe('API error codes', () => {
  test('known codes use the web app’s words in both languages', () => {
    expect(localizeApiError(en, 'invalid_credentials', 'x')).toBe('The email or password is incorrect.')
    expect(localizeApiError(id, 'invalid_credentials', 'x')).toBe('Email atau kata sandi salah.')
    expect(localizeApiError(id, 'rate_limited', 'Too many sign-in attempts. Try again later.')).toBe(
      'Terlalu banyak percobaan. Coba lagi nanti.',
    )
    expect(localizeApiError(id, 'master_protected', 'x')).toBe('Akun Master tidak dapat dihapus.')
    expect(localizeApiError(id, 'telegram_unavailable', 'x')).toBe('Telegram tidak dapat dihubungi. Coba lagi.')
  })

  test('the client’s own codes and server faults read as the generic messages', () => {
    expect(localizeApiError(id, 'network_error', 'x')).toBe(
      'Tidak dapat terhubung ke SmartSafe. Periksa koneksi Anda lalu coba lagi.',
    )
    expect(localizeApiError(en, 'unexpected_response', 'x')).toBe('Something went wrong. Try again in a moment.')
    expect(localizeApiError(id, 'internal_error', 'x')).toBe('Terjadi kesalahan. Coba lagi sebentar lagi.')
  })

  test('an unknown code falls back to the server text', () => {
    expect(localizeApiError(id, 'brand_new_code', 'A new server message.')).toBe('A new server message.')
    expect(localizeApiError(en, 'brand_new_code', 'A new server message.')).toBe('A new server message.')
  })

  test('errorMessage reads the code of an API error, and is generic for anything else', () => {
    expect(errorMessage(new ApiRequestError(409, 'email_taken', 'x'), id)).toBe('Email ini sudah dipakai oleh akun aktif.')
    expect(errorMessage(new Error('boom'), id)).toBe('Terjadi kesalahan. Coba lagi sebentar lagi.')
  })
})

describe('API field messages', () => {
  test('known texts are translated', () => {
    expect(localizeFieldMessage(id, 'The current password is incorrect.')).toBe('Kata sandi saat ini salah.')
    expect(localizeFieldMessage(id, 'The PINs do not match.')).toBe('PIN tidak cocok.')
    expect(localizeFieldMessage(id, 'Telegram did not accept this bot token.')).toBe(
      'Telegram tidak menerima token bot ini.',
    )
    expect(localizeFieldMessage(en, 'This email is already in use.')).toBe('This email is already in use.')
  })

  test('length rules keep their number', () => {
    expect(localizeFieldMessage(id, 'Use at least 12 characters.')).toBe('Gunakan minimal 12 karakter.')
    expect(localizeFieldMessage(id, 'Use at most 100 characters.')).toBe('Gunakan paling banyak 100 karakter.')
  })

  test('schema messages read as an invalid value, and unknown texts pass through', () => {
    expect(localizeFieldMessage(id, "Expected string to match '^[1-4]{6}$'")).toBe('Nilai tidak valid.')
    expect(localizeFieldMessage(id, 'Something new.')).toBe('Something new.')
  })

  test('fieldErrors localizes every field of a 422 and is empty for other errors', () => {
    const error = new ApiRequestError(422, 'validation_failed', 'x', {
      current_password: 'The current password is incorrect.',
      new_password: 'Use a different password.',
    })
    expect(fieldErrors(error, id)).toEqual({
      current_password: 'Kata sandi saat ini salah.',
      new_password: 'Gunakan kata sandi yang berbeda.',
    })
    expect(fieldErrors(new Error('x'), id)).toEqual({})
  })
})
