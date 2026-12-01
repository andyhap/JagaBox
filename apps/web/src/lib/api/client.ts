import type { Translate } from '../i18n'
import { localizeApiError, localizeFieldMessage } from './localize'

// English fallbacks kept on the error itself; the screens show the localized text instead.
const NETWORK_MESSAGE = 'Could not reach SmartSafe. Check your connection and try again.'
const SERVER_MESSAGE = 'Something went wrong. Try again in a moment.'

export class ApiRequestError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Record<string, string>
  readonly retryAfterSeconds: number | undefined

  constructor(
    status: number,
    code: string,
    message: string,
    fields: Record<string, string> = {},
    retryAfterSeconds?: number,
  ) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.code = code
    this.fields = fields
    this.retryAfterSeconds = retryAfterSeconds
  }
}

// Memory only: the CSRF token is reissued by /auth/me, so it never needs browser storage.
let csrfToken: string | undefined
let onUnauthenticated = () => {}

export function setCsrfToken(token: string | undefined) {
  csrfToken = token
}

export function setUnauthenticatedHandler(handler: () => void) {
  onUnauthenticated = handler
}

function stringFields(value: unknown): Record<string, string> {
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  )
}

async function toRequestError(response: Response): Promise<ApiRequestError> {
  const unknownError = new ApiRequestError(response.status, 'unexpected_response', SERVER_MESSAGE)
  if (response.status >= 500) return unknownError

  try {
    const { error } = (await response.json()) as { error?: Record<string, unknown> }
    if (typeof error?.code !== 'string' || typeof error.message !== 'string') return unknownError

    const retryAfter = Number(response.headers.get('retry-after'))
    return new ApiRequestError(
      response.status,
      error.code,
      error.message,
      stringFields(error.fields),
      retryAfter > 0 ? retryAfter : undefined,
    )
  } catch {
    return unknownError
  }
}

export async function apiRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (csrfToken && method !== 'GET') headers['X-CSRF-Token'] = csrfToken

  let response: Response
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })
  } catch {
    throw new ApiRequestError(0, 'network_error', NETWORK_MESSAGE)
  }

  if (!response.ok) {
    const error = await toRequestError(response)
    if (error.code === 'unauthenticated') onUnauthenticated()
    throw error
  }

  if (response.status === 204) return undefined as T

  try {
    return (await response.json()) as T
  } catch {
    throw new ApiRequestError(response.status, 'unexpected_response', SERVER_MESSAGE)
  }
}

/** The message for a failed request in the chosen language; the server text only for an unknown code. */
export function errorMessage(error: unknown, t: Translate): string {
  return error instanceof ApiRequestError ? localizeApiError(t, error.code, error.message) : t('error.server')
}

/** The field messages of a 422 in the chosen language, keyed by API field name; empty otherwise. */
export function fieldErrors(error: unknown, t: Translate): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {}
  return Object.fromEntries(
    Object.entries(error.fields).map(([field, message]) => [field, localizeFieldMessage(t, message)]),
  )
}
