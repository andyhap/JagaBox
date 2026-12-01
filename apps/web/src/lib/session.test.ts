import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { ApiRequestError, apiRequest, errorMessage, setCsrfToken } from './api/client'
import { translators } from './i18n'
import { completePasswordChange, getSession, loadSession, redirectFor, signIn, signOut, updateCurrentUser } from './session'
import type { Session } from './session'

const user = { id: '1', name: 'Member', email: 'member@example.com', role: 'member' as const }
const signedIn = (mustChangePassword = false): Session => ({ status: 'signed-in', user, mustChangePassword })

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

const stateBody = (must_change_password = false) => ({
  user,
  must_change_password,
  session: { expires_at: '2026-11-09T00:00:00Z' },
  csrf_token: 'csrf-value',
})

const unauthenticated = () => json(401, { error: { code: 'unauthenticated', message: 'Sign in to continue.' } })

describe('redirectFor', () => {
  const signedOut: Session = { status: 'signed-out' }

  test('sends a signed-out visitor to Login, except from public pages', () => {
    expect(redirectFor('/', signedOut)).toBe('/login')
    expect(redirectFor('/settings', signedOut)).toBe('/login')
    expect(redirectFor('/login', signedOut)).toBeUndefined()
    expect(redirectFor('/forgot-password', signedOut)).toBeUndefined()
  })

  test('sends a signed-in user away from public pages', () => {
    expect(redirectFor('/login', signedIn())).toBe('/')
    expect(redirectFor('/forgot-password', signedIn())).toBe('/')
    expect(redirectFor('/settings', signedIn())).toBeUndefined()
  })

  test('keeps a temporary-password session on Login', () => {
    expect(redirectFor('/', signedIn(true))).toBe('/login')
    expect(redirectFor('/settings', signedIn(true))).toBe('/login')
    expect(redirectFor('/forgot-password', signedIn(true))).toBe('/login')
    expect(redirectFor('/login', signedIn(true))).toBeUndefined()
  })

  test('treats an unknown path like any protected page', () => {
    expect(redirectFor('/no-such-page', signedOut)).toBe('/login')
    expect(redirectFor('/no-such-page', signedIn())).toBeUndefined()
    expect(redirectFor('/no-such-page', signedIn(true))).toBe('/login')
  })

  test('waits while the session is unknown', () => {
    expect(redirectFor('/settings', { status: 'loading' })).toBeUndefined()
    expect(redirectFor('/settings', { status: 'unavailable' })).toBeUndefined()
  })
})

describe('with a mocked API', () => {
  const fetchMock = mock<typeof fetch>()
  let restoreFetch: () => void

  const lastRequest = () => {
    const [url, init] = fetchMock.mock.calls.at(-1) ?? []
    return { url: url as string, init: init ?? {}, headers: (init?.headers ?? {}) as Record<string, string> }
  }

  beforeEach(() => {
    fetchMock.mockReset()
    const spy = spyOn(globalThis, 'fetch').mockImplementation(fetchMock as unknown as typeof fetch)
    restoreFetch = () => spy.mockRestore()
    setCsrfToken(undefined)
  })

  afterEach(() => restoreFetch())

  describe('apiRequest', () => {
    test('sends JSON under /api/v1 and returns the body', async () => {
      fetchMock.mockResolvedValue(json(200, { ok: true }))

      expect(await apiRequest('POST', '/thing', { a: 1 })).toEqual({ ok: true })
      expect(lastRequest().url).toBe('/api/v1/thing')
      expect(lastRequest().headers['Content-Type']).toBe('application/json')
      expect(lastRequest().init.body).toBe('{"a":1}')
    })

    test('adds the CSRF token to state-changing requests only', async () => {
      setCsrfToken('csrf-value')
      fetchMock.mockImplementation(async () => json(200, {}))

      await apiRequest('GET', '/thing')
      expect(lastRequest().headers['X-CSRF-Token']).toBeUndefined()

      await apiRequest('PATCH', '/thing', {})
      expect(lastRequest().headers['X-CSRF-Token']).toBe('csrf-value')
    })

    test('handles an empty 204', async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
      expect(await apiRequest('DELETE', '/thing')).toBeUndefined()
    })

    test('keeps the code, message, and string fields of an API error', async () => {
      fetchMock.mockResolvedValue(
        json(409, { error: { code: 'email_taken', message: 'In use.', fields: { email: 'Taken.', bad: 1 } } }),
      )
      const error = await apiRequest('POST', '/thing', {}).catch((caught: unknown) => caught)

      expect(error).toBeInstanceOf(ApiRequestError)
      expect(error).toMatchObject({ status: 409, code: 'email_taken', message: 'In use.', fields: { email: 'Taken.' } })
    })

    test('reads Retry-After from a rate limit', async () => {
      fetchMock.mockResolvedValue(
        new Response(JSON.stringify({ error: { code: 'rate_limited', message: 'Later.' } }), {
          status: 429,
          headers: { 'retry-after': '42' },
        }),
      )
      expect(await apiRequest('POST', '/thing', {}).catch((caught: unknown) => caught)).toMatchObject({
        retryAfterSeconds: 42,
      })
    })

    test('hides server failures and non-JSON answers', async () => {
      fetchMock.mockResolvedValue(new Response('<html>proxy error</html>', { status: 502 }))
      const failure = await apiRequest('GET', '/thing').catch((caught: unknown) => caught)
      expect(errorMessage(failure, translators.en)).toBe('Something went wrong. Try again in a moment.')
      expect(errorMessage(failure, translators.id)).toBe('Terjadi kesalahan. Coba lagi sebentar lagi.')

      // A missing proxy can answer an API path with the HTML app and a 200.
      fetchMock.mockResolvedValue(new Response('<!doctype html>', { status: 200 }))
      const html = await apiRequest('GET', '/thing').catch((caught: unknown) => caught)
      expect(html).toMatchObject({ code: 'unexpected_response' })
    })

    test('reports a network failure', async () => {
      fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
      expect(await apiRequest('GET', '/thing').catch((caught: unknown) => caught)).toMatchObject({
        status: 0,
        code: 'network_error',
      })
    })
  })

  describe('session state', () => {
    test('a valid session signs in and stores the CSRF token', async () => {
      fetchMock.mockResolvedValue(json(200, stateBody()))
      await loadSession()
      expect(getSession()).toEqual(signedIn())

      fetchMock.mockImplementation(async () => json(200, {}))
      await apiRequest('POST', '/thing', {})
      expect(lastRequest().headers['X-CSRF-Token']).toBe('csrf-value')
    })

    test('a 401 is signed out, while an outage is unavailable', async () => {
      fetchMock.mockResolvedValue(unauthenticated())
      await loadSession()
      expect(getSession()).toEqual({ status: 'signed-out' })

      fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
      await loadSession()
      expect(getSession()).toEqual({ status: 'unavailable' })
    })

    test('a wrong password leaves the session signed out', async () => {
      fetchMock.mockResolvedValue(json(200, stateBody()))
      await loadSession()
      fetchMock.mockResolvedValue(unauthenticated())
      await loadSession()

      fetchMock.mockResolvedValue(json(401, { error: { code: 'invalid_credentials', message: 'Incorrect.' } }))
      await expect(signIn({ email: 'a@b.co', password: 'x', remember_me: false })).rejects.toThrow('Incorrect.')
      expect(getSession()).toEqual({ status: 'signed-out' })
    })

    test('any request that finds the session ended signs out', async () => {
      fetchMock.mockResolvedValue(json(200, stateBody()))
      await signIn({ email: 'a@b.co', password: 'x', remember_me: true })
      expect(JSON.parse(lastRequest().init.body as string)).toMatchObject({ remember_me: true })

      fetchMock.mockResolvedValue(unauthenticated())
      await apiRequest('GET', '/profile').catch(() => {})
      expect(getSession()).toEqual({ status: 'signed-out' })
    })

    test('a failed logout keeps the session, because the server did not revoke it', async () => {
      fetchMock.mockResolvedValue(json(200, stateBody()))
      await signIn({ email: 'a@b.co', password: 'x', remember_me: false })

      fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
      await expect(signOut()).rejects.toBeInstanceOf(ApiRequestError)
      expect(getSession()).toEqual(signedIn())

      fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
      await signOut()
      expect(getSession()).toEqual({ status: 'signed-out' })
    })

    test('logout of an already ended session counts as signed out', async () => {
      fetchMock.mockResolvedValue(json(200, stateBody()))
      await signIn({ email: 'a@b.co', password: 'x', remember_me: false })

      fetchMock.mockResolvedValue(unauthenticated())
      await signOut()
      expect(getSession()).toEqual({ status: 'signed-out' })
    })

    test('finishing the password change opens the app', async () => {
      fetchMock.mockResolvedValue(json(200, stateBody(true)))
      await signIn({ email: 'a@b.co', password: 'x', remember_me: false })
      expect(getSession()).toEqual(signedIn(true))

      completePasswordChange()
      expect(getSession()).toEqual(signedIn(false))
    })

    test('a saved name updates the current user', async () => {
      fetchMock.mockResolvedValue(json(200, stateBody()))
      await signIn({ email: 'a@b.co', password: 'x', remember_me: false })

      updateCurrentUser({ name: 'Renamed' })
      expect(getSession()).toEqual({ ...signedIn(), user: { ...user, name: 'Renamed' } } as Session)
    })
  })
})
