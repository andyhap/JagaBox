// Runs against a real PostgreSQL database, because the session rules live in queries.
// Set TEST_DATABASE_URL to a migrated database whose name ends in `_test`. Its rows are deleted.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import type { ErrorBody } from '../lib/errors'
import { hashPassword } from '../lib/password'
import { SESSION_COOKIE, sessionGuard } from '../lib/session-guard'
import { hashSessionToken } from '../lib/session-token'
import { authRoutes } from './auth'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

type LoginBody = {
  user: { id: string; email: string; role: string }
  must_change_password: boolean
  session: { expires_at: string }
  csrf_token?: string
  token?: string
}

describe.skipIf(!usableDatabase)('auth routes', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const password = 'correct horse battery'
  const email = 'member@example.com'
  const DAY_MS = 24 * 60 * 60 * 1000

  let clock = Date.now()
  const passwordHash = hashPassword(password)

  const buildApp = (options: { trustedProxyIpHeader?: string } = {}) =>
    createApp()
      .use(authRoutes({ db, secureCookies: true, now: () => clock, ...options }))
      .use(sessionGuard(db))
      .get('/api/v1/test/data', () => 'protected data', { session: 'active' })
      .post('/api/v1/test/data', () => 'changed', { session: 'active' })

  let app = buildApp()

  const request = (path: string, init: RequestInit = {}) =>
    app.handle(new Request(`http://localhost/api/v1${path}`, init))

  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    })

  const login = (body: Record<string, unknown> = {}, headers?: Record<string, string>) =>
    post('/auth/login', { email, password, ...body }, headers)

  const sessionCookieOf = (response: Response) => {
    const header = response.headers.getSetCookie().find((value) => value.startsWith(`${SESSION_COOKIE}=`))
    return header?.split(';')[0] ?? ''
  }

  const signIn = async () => {
    const response = await login()
    const body = (await response.json()) as LoginBody
    return { cookie: sessionCookieOf(response), csrf: body.csrf_token ?? '', body }
  }

  const errorCode = async (response: Response) => ((await response.json()) as ErrorBody).error.code

  const createUser = async (data: Record<string, unknown> = {}) =>
    db.user.create({
      data: { name: 'Test Member', email, passwordHash: await passwordHash, role: 'member', ...data },
    })

  beforeEach(async () => {
    await db.safePin.deleteMany()
    await db.accountAuditLog.deleteMany()
    await db.session.deleteMany()
    await db.user.updateMany({ data: { createdByUserId: null } })
    await db.user.deleteMany()
    clock = Date.now()
    app = buildApp()
  })

  afterAll(() => db.$disconnect())

  describe('login', () => {
    test('web login sets the cookie and never returns the token', async () => {
      await createUser()
      const response = await login({ email: '  MEMBER@example.com ' })
      const text = await response.text()
      const body = JSON.parse(text) as LoginBody
      const setCookie = response.headers.getSetCookie().join('; ')

      expect(response.status).toBe(200)
      expect(body.user.email).toBe(email)
      expect(body.csrf_token).toBeString()
      expect(body.token).toBeUndefined()
      expect(text).not.toContain('passwordHash')
      expect(text).not.toContain(sessionCookieOf(response).split('=')[1]!)
      expect(setCookie).toContain('HttpOnly')
      expect(setCookie).toContain('Secure')
      expect(setCookie).toContain('SameSite=Lax')
      expect(setCookie).toContain('Path=/api')
      expect(setCookie).not.toContain('Domain')
      expect(response.headers.get('cache-control')).toBe('no-store')
    })

    test('mobile login returns the token in the body and sets no cookie', async () => {
      await createUser()
      const response = await login({ client_type: 'android' })
      const body = (await response.json()) as LoginBody

      expect(response.status).toBe(200)
      expect(body.token).toBeString()
      expect(body.csrf_token).toBeUndefined()
      expect(response.headers.getSetCookie()).toEqual([])
    })

    test('stores only a hash of the token', async () => {
      await createUser()
      const { token } = (await (await login({ client_type: 'ios' })).json()) as { token: string }
      const session = await db.session.findFirstOrThrow()

      expect(session.tokenHash).toBe(hashSessionToken(token))
      expect(session.tokenHash).not.toBe(token)
      expect(session.clientType).toBe('ios')
    })

    test('session lasts 7 days, or 30 with Remember me', async () => {
      await createUser()
      const daysLeft = async (remember_me: boolean) => {
        const body = (await (await login({ remember_me })).json()) as LoginBody
        return Math.round((new Date(body.session.expires_at).getTime() - Date.now()) / DAY_MS)
      }

      expect(await daysLeft(false)).toBe(7)
      expect(await daysLeft(true)).toBe(30)
    })

    test('every failure gets the same response', async () => {
      await createUser()
      await createUser({ email: 'gone@example.com', isActive: false, deletedAt: new Date() })
      await createUser({
        email: 'expired@example.com',
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(Date.now() - 1000),
      })

      const attempts = await Promise.all([
        login({ password: 'wrong password here' }),
        login({ email: 'nobody@example.com' }),
        login({ email: 'gone@example.com' }),
        login({ email: 'expired@example.com' }),
      ])
      const bodies = await Promise.all(attempts.map((response) => response.text()))

      expect(attempts.map((response) => response.status)).toEqual([401, 401, 401, 401])
      expect(new Set(bodies).size).toBe(1)
      expect(await db.session.count()).toBe(0)
    })

    test('a role in the body is ignored', async () => {
      await createUser()
      const body = (await (await login({ role: 'master' })).json()) as LoginBody
      expect(body.user.role).toBe('member')
    })

    test('an HTML form post cannot sign in', async () => {
      await createUser()
      const response = await request('/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ email, password }).toString(),
      })

      expect(response.status).toBe(400)
      expect(await db.session.count()).toBe(0)
    })

    test('JSON sent as text/plain cannot sign in', async () => {
      await createUser()
      const response = await request('/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'text/plain' },
        body: JSON.stringify({ email, password }),
      })

      expect(response.status).toBe(415)
      expect(await db.session.count()).toBe(0)
    })

    test('a JSON content type with a charset is accepted', async () => {
      await createUser()
      const response = await login({}, { 'content-type': 'application/json; charset=utf-8' })
      expect(response.status).toBe(200)
    })
  })

  describe('login rate limit', () => {
    const fromIp = (ip: string, target = email) => login({ email: target, password: 'wrong password here' }, { 'x-real-ip': ip })

    beforeEach(() => {
      app = buildApp({ trustedProxyIpHeader: 'x-real-ip' })
    })

    test('blocks an account after 5 attempts from one IP, even with the right password', async () => {
      await createUser()
      for (let attempt = 0; attempt < 5; attempt += 1) expect((await fromIp('10.0.0.1')).status).toBe(401)

      const blocked = await login({}, { 'x-real-ip': '10.0.0.1' })
      expect(blocked.status).toBe(429)
      expect(await errorCode(blocked)).toBe('rate_limited')
      expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
    })

    test('another IP can still sign in to that account', async () => {
      await createUser()
      for (let attempt = 0; attempt < 6; attempt += 1) await fromIp('10.0.0.1')
      expect((await login({}, { 'x-real-ip': '10.0.0.2' })).status).toBe(200)
    })

    test('blocks an IP after 20 attempts across accounts', async () => {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        expect((await fromIp('10.0.0.3', `user${attempt}@example.com`)).status).toBe(401)
      }
      expect((await fromIp('10.0.0.3', 'another@example.com')).status).toBe(429)
    })

    test('unregistered emails are limited the same way', async () => {
      for (let attempt = 0; attempt < 5; attempt += 1) await fromIp('10.0.0.4', 'nobody@example.com')
      expect((await fromIp('10.0.0.4', 'nobody@example.com')).status).toBe(429)
    })

    test('the limit reopens after 15 minutes', async () => {
      await createUser()
      for (let attempt = 0; attempt < 5; attempt += 1) await fromIp('10.0.0.5')
      clock += 15 * 60 * 1000
      expect((await login({}, { 'x-real-ip': '10.0.0.5' })).status).toBe(200)
    })

    test('a client-sent header is ignored unless a proxy is configured', async () => {
      app = buildApp()
      await createUser()
      for (let attempt = 0; attempt < 5; attempt += 1) await fromIp(`10.1.0.${attempt}`)
      expect((await fromIp('10.1.0.99')).status).toBe(429)
    })
  })

  describe('session checks', () => {
    test('/me works with the cookie and returns the CSRF token', async () => {
      await createUser()
      const { cookie, csrf, body } = await signIn()
      const response = await request('/auth/me', { headers: { cookie } })
      const me = (await response.json()) as LoginBody

      expect(response.status).toBe(200)
      expect(me.user).toEqual(body.user)
      expect(me.csrf_token).toBe(csrf)
    })

    test('/me works with Bearer and returns no CSRF token', async () => {
      await createUser()
      const { token } = (await (await login({ client_type: 'android' })).json()) as { token: string }
      const response = await request('/auth/me', { headers: { authorization: `Bearer ${token}` } })
      const me = (await response.json()) as LoginBody

      expect(response.status).toBe(200)
      expect(me.csrf_token).toBeUndefined()
    })

    test('missing, malformed, and unknown credentials are rejected', async () => {
      const responses = await Promise.all([
        request('/auth/me'),
        request('/auth/me', { headers: { cookie: `${SESSION_COOKIE}=not-a-token` } }),
        request('/auth/me', { headers: { authorization: 'Basic abc' } }),
        request('/auth/me', { headers: { authorization: `Bearer ${'a'.repeat(43)}` } }),
      ])

      for (const response of responses) {
        expect(response.status).toBe(401)
        expect(await errorCode(response)).toBe('unauthenticated')
      }
    })

    test('a malformed Authorization header does not fall back to the cookie', async () => {
      await createUser()
      const { cookie } = await signIn()
      const response = await request('/auth/me', { headers: { cookie, authorization: 'Basic abc' } })
      expect(response.status).toBe(401)
    })

    test('expired sessions are rejected', async () => {
      await createUser()
      const { cookie } = await signIn()
      await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
      expect((await request('/auth/me', { headers: { cookie } })).status).toBe(401)
    })

    test('sessions of a deactivated user are rejected', async () => {
      const user = await createUser()
      const { cookie } = await signIn()
      await db.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } })
      expect((await request('/auth/me', { headers: { cookie } })).status).toBe(401)
    })

    test('last activity is written at most every 5 minutes', async () => {
      await createUser()
      const { cookie } = await signIn()
      const stale = new Date(Date.now() - 6 * 60 * 1000)
      await db.session.updateMany({ data: { lastActivityAt: stale } })

      await request('/auth/me', { headers: { cookie } })
      const refreshed = (await db.session.findFirstOrThrow()).lastActivityAt
      expect(refreshed.getTime()).toBeGreaterThan(stale.getTime())

      await request('/auth/me', { headers: { cookie } })
      expect((await db.session.findFirstOrThrow()).lastActivityAt).toEqual(refreshed)
    })
  })

  describe('CSRF', () => {
    const logout = (headers: Record<string, string>) => request('/auth/logout', { method: 'POST', headers })

    test('a cookie request without the token is refused and keeps the session', async () => {
      await createUser()
      const { cookie } = await signIn()
      const response = await logout({ cookie })

      expect(response.status).toBe(403)
      expect(await errorCode(response)).toBe('csrf_failed')
      expect((await request('/auth/me', { headers: { cookie } })).status).toBe(200)
    })

    test('a token from another session is refused', async () => {
      await createUser()
      const first = await signIn()
      const second = await signIn()
      expect((await logout({ cookie: first.cookie, 'x-csrf-token': second.csrf })).status).toBe(403)
    })

    test('Bearer requests do not need it', async () => {
      await createUser()
      const { token } = (await (await login({ client_type: 'ios' })).json()) as { token: string }
      expect((await logout({ authorization: `Bearer ${token}` })).status).toBe(204)
    })
  })

  describe('logout', () => {
    test('revokes the session on the server and clears the cookie with its path', async () => {
      await createUser()
      const { cookie, csrf } = await signIn()
      const response = await request('/auth/logout', {
        method: 'POST',
        headers: { cookie, 'x-csrf-token': csrf },
      })
      const cleared = response.headers.getSetCookie().join('; ')

      expect(response.status).toBe(204)
      expect(await response.text()).toBe('')
      expect(cleared).toContain(`${SESSION_COOKIE}=`)
      expect(cleared).toContain('Path=/api')
      expect((await db.session.findFirstOrThrow()).revokedAt).not.toBeNull()
      expect((await request('/auth/me', { headers: { cookie } })).status).toBe(401)
    })

    test('leaves the sessions on other devices alone', async () => {
      await createUser()
      const first = await signIn()
      const second = await signIn()
      await request('/auth/logout', {
        method: 'POST',
        headers: { cookie: first.cookie, 'x-csrf-token': first.csrf },
      })
      expect((await request('/auth/me', { headers: { cookie: second.cookie } })).status).toBe(200)
    })
  })

  describe('first-login gate', () => {
    const createTemporaryUser = () =>
      createUser({ mustChangePassword: true, tempPasswordExpiresAt: new Date(Date.now() + DAY_MS) })

    test('login reports the flag and /me stays available', async () => {
      await createTemporaryUser()
      const { cookie, body } = await signIn()

      expect(body.must_change_password).toBe(true)
      const me = (await (await request('/auth/me', { headers: { cookie } })).json()) as LoginBody
      expect(me.must_change_password).toBe(true)
    })

    test('other protected routes return 403', async () => {
      await createTemporaryUser()
      const { cookie, csrf } = await signIn()

      const read = await request('/test/data', { headers: { cookie } })
      const write = await request('/test/data', { method: 'POST', headers: { cookie, 'x-csrf-token': csrf } })

      expect(read.status).toBe(403)
      expect(await errorCode(read)).toBe('password_change_required')
      expect(write.status).toBe(403)
    })

    test('the gate also applies to Bearer sessions', async () => {
      await createTemporaryUser()
      const { token } = (await (await login({ client_type: 'android' })).json()) as { token: string }
      const response = await request('/test/data', { headers: { authorization: `Bearer ${token}` } })
      expect(response.status).toBe(403)
    })

    test('logout stays available', async () => {
      await createTemporaryUser()
      const { cookie, csrf } = await signIn()
      const response = await request('/auth/logout', {
        method: 'POST',
        headers: { cookie, 'x-csrf-token': csrf },
      })
      expect(response.status).toBe(204)
    })

    test('a normal user reaches the protected route', async () => {
      await createUser()
      const { cookie } = await signIn()
      expect((await request('/test/data', { headers: { cookie } })).status).toBe(200)
    })
  })
})
