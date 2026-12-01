import type { MessageKey, Translate } from '../i18n'

// The API answers in plain English. These map what it is known to send, by error code or
// by the exact field text, to the web app's own words in the chosen language. Anything not
// known passes through unchanged, so a new server message still shows up.

const API_ERROR_KEYS: Record<string, MessageKey> = {
  invalid_credentials: 'apiError.invalid_credentials',
  unauthenticated: 'apiError.unauthenticated',
  csrf_failed: 'apiError.csrf_failed',
  forbidden: 'apiError.forbidden',
  password_change_required: 'apiError.password_change_required',
  temporary_password_expired: 'apiError.temporary_password_expired',
  master_protected: 'apiError.master_protected',
  not_found: 'apiError.not_found',
  email_taken: 'apiError.email_taken',
  invalid_code: 'apiError.invalid_code',
  invalid_grant: 'apiError.invalid_grant',
  validation_failed: 'apiError.validation_failed',
  invalid_body: 'apiError.invalid_body',
  payload_too_large: 'apiError.payload_too_large',
  rate_limited: 'apiError.rate_limited',
  already_registered: 'apiError.already_registered',
  not_registered: 'apiError.not_registered',
  key_exists: 'apiError.key_exists',
  no_active_key: 'apiError.no_active_key',
  telegram_not_configured: 'apiError.telegram_not_configured',
  telegram_token_unreadable: 'apiError.telegram_token_unreadable',
  telegram_unavailable: 'apiError.telegram_unavailable',
  config_unavailable: 'apiError.config_unavailable',
  storage_unavailable: 'apiError.storage_unavailable',
  // Set by the web client itself, not the API.
  network_error: 'error.network',
  unexpected_response: 'error.server',
  // Server faults read as the same generic failure.
  internal_error: 'error.server',
  unsupported_media_type: 'error.server',
}

/** The words for an API error code, or the server's own text for a code the web does not know. */
export function localizeApiError(t: Translate, code: string, serverMessage: string): string {
  const key = API_ERROR_KEYS[code]
  return key ? t(key) : serverMessage
}

const FIELD_KEYS: Record<string, MessageKey> = {
  'The current password is incorrect.': 'field.currentPasswordIncorrect',
  'Use a different password.': 'field.differentPassword',
  'The passwords do not match.': 'validation.passwordsMismatch',
  'The PINs do not match.': 'validation.pinsMismatch',
  'This email is already in use.': 'field.emailInUse',
  'The code is incorrect or has expired. Request a new code if needed.': 'field.codeIncorrect',
  'Enter a full name.': 'validation.fullName',
  'Enter an email address.': 'validation.email',
  'Enter a valid email address.': 'validation.emailInvalid',
  'Enter the bot token from @BotFather.': 'field.botTokenRequired',
  'Telegram did not accept this bot token.': 'field.botTokenRejected',
  'Enter the group chat ID, for example -1001234567890.': 'field.chatIdInvalid',
  'Invalid value.': 'field.invalidValue',
}

/** A field message from a 422 in the chosen language. */
export function localizeFieldMessage(t: Translate, message: string): string {
  const key = FIELD_KEYS[message]
  if (key) return t(key)

  const length = /^Use at (least|most) (\d+) characters\.$/.exec(message)
  if (length) return t(length[1] === 'least' ? 'validation.minLength' : 'validation.maxLength', { n: length[2] })

  // Schema checks come back as "Expected string ...", which no one should have to read.
  if (message.startsWith('Expected ')) return t('field.invalidValue')
  return message
}
