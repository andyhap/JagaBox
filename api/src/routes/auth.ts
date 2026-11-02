import { Elysia, t } from 'elysia'
import type { Cookie } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import { MAX_EMAIL_LENGTH, normalizeEmail } from '../lib/accounts'
import { ApiError } from '../lib/errors'
import { MAX_PASSWORD_LENGTH } from '../lib/password'
import { AttemptLimiter } from '../lib/rate-limit'
import { SESSION_COOKIE, sessionGuard } from '../lib/session-guard'
import { csrfTokenFor } from '../lib/session-token'
import { login, revokeSession } from '../services/auth'
import type { ActiveSession } from '../services/auth'

const LOGIN_WINDOW_MS = 15 * 60 * 1000
const MAX_ATTEMPTS_PER_ACCOUNT_AND_IP = 5
const MAX_ATTEMPTS_PER_IP = 20

export type AuthRoutesOptions = {
  db: PrismaClient
  secureCookies: boolean
  /** Set only behind a reverse proxy that overwrites this header. */
  trustedProxyIpHeader?: string
  now?: () => number
}

function sessionState({ expiresAt, user }: ActiveSession) {
  return {
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
    must_change_password: user.mustChangePassword,
    session: { expires_at: expiresAt.toISOString() },
  }
}

export function authRoutes({ db, secureCookies, trustedProxyIpHeader, now }: AuthRoutesOptions) {
  const accountLimiter = new AttemptLimiter(MAX_ATTEMPTS_PER_ACCOUNT_AND_IP, LOGIN_WINDOW_MS, now)
  const ipLimiter = new AttemptLimiter(MAX_ATTEMPTS_PER_IP, LOGIN_WINDOW_MS, now)

  const clientIp = (request: Request, requestIp: string | undefined) =>
    (trustedProxyIpHeader ? request.headers.get(trustedProxyIpHeader) : requestIp) ?? 'unknown'

  const cookieAttributes = {
    httpOnly: true,
    secure: secureCookies,
    sameSite: 'lax',
    path: '/api',
  } as const

  const clearSessionCookie = (cookie: Cookie<unknown>) => {
    cookie.set({ ...cookieAttributes, value: '', expires: new Date(0), maxAge: 0 })
  }

  return new Elysia({ prefix: '/api/v1/auth' })
    .use(sessionGuard(db))
    .onAfterHandle(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .post(
      '/login',
      async ({ body, cookie, request, server, set }) => {
        const ip = clientIp(request, server?.requestIP(request)?.address)
        const accountKey = `${normalizeEmail(body.email)}|${ip}`

        // Counted before the password check, so parallel guesses cannot pass the limit.
        const retryAfter = accountLimiter.take(accountKey) ?? ipLimiter.take(ip)
        if (retryAfter !== undefined) {
          set.headers['retry-after'] = String(retryAfter)
          throw new ApiError(429, 'rate_limited', 'Too many sign-in attempts. Try again later.')
        }

        const clientType = body.client_type ?? 'web'
        const result = await login(db, {
          email: body.email,
          password: body.password,
          rememberMe: body.remember_me ?? false,
          clientType,
        })
        if (!result) throw new ApiError(401, 'invalid_credentials', 'The email or password is incorrect.')

        accountLimiter.refund(accountKey)
        ipLimiter.refund(ip)

        const { token, session } = result
        if (clientType !== 'web') return { ...sessionState(session), token }

        cookie[SESSION_COOKIE]!.set({ ...cookieAttributes, value: token, expires: session.expiresAt })
        return { ...sessionState(session), csrf_token: csrfTokenFor(token) }
      },
      {
        parse: 'json',
        // `parse` ignores the header, so this is checked too. A cross-site page cannot
        // send application/json without a preflight, which blocks login CSRF.
        beforeHandle({ request }) {
          const contentType = request.headers.get('content-type')?.toLowerCase() ?? ''
          if (!/^application\/json\s*(;|$)/.test(contentType)) {
            throw new ApiError(415, 'unsupported_media_type', 'Send the request as JSON.')
          }
        },
        body: t.Object({
          email: t.String({ minLength: 1, maxLength: MAX_EMAIL_LENGTH }),
          password: t.String({ minLength: 1, maxLength: MAX_PASSWORD_LENGTH }),
          remember_me: t.Optional(t.Boolean()),
          client_type: t.Optional(t.Union([t.Literal('web'), t.Literal('android'), t.Literal('ios')])),
        }),
      },
    )
    .post(
      '/logout',
      async ({ auth, cookie, set }) => {
        await revokeSession(db, auth.session.id)
        if (auth.transport === 'cookie') clearSessionCookie(cookie[SESSION_COOKIE]!)
        set.status = 204
      },
      { session: 'password-change' },
    )
    .get(
      '/me',
      ({ auth }) => ({
        ...sessionState(auth.session),
        ...(auth.transport === 'cookie' && { csrf_token: csrfTokenFor(auth.token) }),
      }),
      { session: 'password-change' },
    )
}
