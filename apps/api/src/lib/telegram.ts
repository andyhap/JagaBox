const TELEGRAM_API = 'https://api.telegram.org'
const REQUEST_TIMEOUT_MS = 10_000
// A photo of up to 300 KB goes up over the server's link, which takes longer than a message.
const PHOTO_TIMEOUT_MS = 30_000
const MAX_RETRY_AFTER_SECONDS = 3600

// The short codes in docs/system-design/api-contracts.md, section 7.3.
export type TelegramErrorCode =
  | 'timeout'
  | 'network_error'
  | 'rate_limited'
  | 'provider_error'
  | 'token_invalid'
  | 'chat_not_found'
  | 'bot_forbidden'
  | 'bad_request'

export type TelegramFailure = {
  ok: false
  code: TelegramErrorCode
  retryable: boolean
  retryAfterSeconds?: number
}

export type TelegramResult<T> = { ok: true; value: T } | TelegramFailure

export type TelegramClient = {
  getMe(botToken: string): Promise<TelegramResult<{ username: string | null }>>
  sendMessage(botToken: string, chatId: string, text: string): Promise<TelegramResult<{ messageId: number }>>
  /** Sends a JPEG with a plain-text caption of at most 1024 characters. */
  sendPhoto(botToken: string, chatId: string, photo: Blob, caption: string): Promise<TelegramResult<{ messageId: number }>>
}

const RETRYABLE = new Set<TelegramErrorCode>(['timeout', 'network_error', 'rate_limited', 'provider_error'])

function failure(code: TelegramErrorCode, retryAfterSeconds?: number): TelegramFailure {
  return { ok: false, code, retryable: RETRYABLE.has(code), ...(retryAfterSeconds !== undefined && { retryAfterSeconds }) }
}

function isTimeout(error: unknown) {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
}

type TelegramPayload = {
  ok?: unknown
  result?: unknown
  description?: unknown
  parameters?: { retry_after?: unknown }
}

/**
 * Sorts a Telegram answer into a short code. The description is read only to tell
 * "chat not found" apart and is never returned, stored, or logged.
 */
export function classifyTelegramError(status: number, payload: TelegramPayload | undefined): TelegramFailure {
  if (status === 429) {
    const retryAfter = Number(payload?.parameters?.retry_after)
    const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(Math.ceil(retryAfter), MAX_RETRY_AFTER_SECONDS) : undefined
    return failure('rate_limited', seconds)
  }
  if (status >= 500) return failure('provider_error')
  // Telegram answers 404 for a token it does not know.
  if (status === 401 || status === 404) return failure('token_invalid')
  if (status === 403) return failure('bot_forbidden')
  if (status === 400) {
    const description = typeof payload?.description === 'string' ? payload.description.toLowerCase() : ''
    return failure(description.includes('chat not found') ? 'chat_not_found' : 'bad_request')
  }
  return failure(payload === undefined ? 'provider_error' : 'bad_request')
}

function messageIdOf(result: TelegramResult<unknown>): TelegramResult<{ messageId: number }> {
  if (!result.ok) return result
  const messageId = (result.value as { message_id?: unknown } | null)?.message_id
  return { ok: true, value: { messageId: typeof messageId === 'number' ? messageId : 0 } }
}

/**
 * The Telegram Bot API. The token is part of every request URL, so a fetch error is
 * reduced to its kind before it leaves this module: the error itself can carry the URL.
 */
export function createTelegramClient(send: typeof fetch = fetch): TelegramClient {
  async function call(
    botToken: string,
    method: string,
    body: Record<string, unknown> | FormData,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<TelegramResult<unknown>> {
    let response: Response
    let payload: TelegramPayload | undefined
    try {
      // A FormData body sets its own multipart Content-Type with the boundary.
      response = await send(`${TELEGRAM_API}/bot${botToken}/${method}`, {
        method: 'POST',
        ...(body instanceof FormData
          ? { body }
          : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(timeoutMs),
      })
      payload = await response.json().then(
        (value: unknown) => (value !== null && typeof value === 'object' ? (value as TelegramPayload) : undefined),
        (error: unknown) => {
          if (isTimeout(error)) throw error
          return undefined
        },
      )
    } catch (error) {
      return failure(isTimeout(error) ? 'timeout' : 'network_error')
    }

    if (response.ok && payload?.ok === true) return { ok: true, value: payload.result }
    // A 2xx answer without `ok: true` is not a Telegram answer we understand.
    if (response.ok) return failure('provider_error')
    return classifyTelegramError(response.status, payload)
  }

  return {
    async getMe(botToken) {
      const result = await call(botToken, 'getMe', {})
      if (!result.ok) return result
      const username = (result.value as { username?: unknown } | null)?.username
      return { ok: true, value: { username: typeof username === 'string' ? username : null } }
    },

    async sendMessage(botToken, chatId, text) {
      const result = await call(botToken, 'sendMessage', {
        chat_id: chatId,
        text,
        link_preview_options: { is_disabled: true },
      })
      return messageIdOf(result)
    },

    async sendPhoto(botToken, chatId, photo, caption) {
      const form = new FormData()
      form.append('chat_id', chatId)
      form.append('caption', caption)
      form.append('photo', photo, 'photo.jpg')
      return messageIdOf(await call(botToken, 'sendPhoto', form, PHOTO_TIMEOUT_MS))
    },
  }
}
