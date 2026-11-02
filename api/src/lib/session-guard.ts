import { Elysia } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import { findActiveSession } from '../services/auth'
import type { ActiveSession } from '../services/auth'
import { ApiError } from './errors'
import { isValidCsrfToken } from './session-token'

export const SESSION_COOKIE = 'smartsafe_session'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * `active` is the default for protected routes. `master` also requires that role.
 * `password-change` admits a session that still has to replace a temporary
 * password, so only the routes that finish or leave that flow may use it.
 */
export type SessionMode = 'active' | 'master' | 'password-change'

export type Authenticated = {
  session: ActiveSession
  token: string
  transport: 'cookie' | 'bearer'
}

const unauthenticated = () => new ApiError(401, 'unauthenticated', 'Sign in to continue.')

function presentedCredential(authorization: string | undefined, cookieValue: unknown) {
  if (authorization === undefined) {
    return { token: cookieValue, transport: 'cookie' as const }
  }
  // A bad header never falls back to the cookie, because the caller chose Bearer.
  const [scheme, token, extra] = authorization.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || extra !== undefined) throw unauthenticated()
  return { token, transport: 'bearer' as const }
}

export function sessionGuard(db: PrismaClient) {
  return new Elysia({ name: 'session-guard' }).macro({
    session: (mode: SessionMode) => ({
      async resolve({ headers, cookie, request }): Promise<{ auth: Authenticated }> {
        const { token, transport } = presentedCredential(headers.authorization, cookie[SESSION_COOKIE]?.value)

        const session = await findActiveSession(db, token)
        if (!session) throw unauthenticated()
        const verifiedToken = token as string

        if (
          transport === 'cookie' &&
          !SAFE_METHODS.has(request.method) &&
          !isValidCsrfToken(verifiedToken, headers['x-csrf-token'])
        ) {
          throw new ApiError(403, 'csrf_failed', 'Refresh the page and try again.')
        }

        if (session.user.mustChangePassword && mode !== 'password-change') {
          throw new ApiError(403, 'password_change_required', 'Change your temporary password to continue.')
        }

        if (mode === 'master' && session.user.role !== 'master') {
          throw new ApiError(403, 'forbidden', 'You do not have access to this action.')
        }

        return { auth: { session, token: verifiedToken, transport } }
      },
    }),
  })
}
