import { Elysia, t } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import { nameError } from '../lib/accounts'
import { ApiError, validationError } from '../lib/errors'
import { MAX_PASSWORD_LENGTH, passwordError } from '../lib/password'
import { AttemptLimiter } from '../lib/rate-limit'
import { sessionGuard } from '../lib/session-guard'
import { changePassword, updateName } from '../services/profile'

const PASSWORD_WINDOW_MS = 15 * 60 * 1000
const MAX_PASSWORD_ATTEMPTS = 5

export type ProfileRoutesOptions = {
  db: PrismaClient
  now?: () => number
}

export function profileRoutes({ db, now }: ProfileRoutesOptions) {
  const passwordLimiter = new AttemptLimiter(MAX_PASSWORD_ATTEMPTS, PASSWORD_WINDOW_MS, now)

  return new Elysia({ prefix: '/api/v1/profile' })
    .use(sessionGuard(db))
    .onAfterHandle(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .get(
      '/',
      ({ auth }) => {
        const { id, name, email, role } = auth.session.user
        return { id, name, email, role }
      },
      { session: 'active' },
    )
    .patch(
      '/',
      ({ auth, body }) => {
        const problem = nameError(body.name)
        if (problem) throw validationError({ name: problem })
        return updateName(db, auth.session.user.id, body.name)
      },
      { session: 'master', body: t.Object({ name: t.String() }) },
    )
    .post(
      '/change-password',
      async ({ auth, body, set }) => {
        const problem = passwordError(body.new_password)
        if (problem) throw validationError({ new_password: problem })
        if (body.confirm_password !== body.new_password) {
          throw validationError({ confirm_password: 'The passwords do not match.' })
        }

        // Stops a stolen session from guessing the password it does not know.
        const userId = auth.session.user.id
        const retryAfter = passwordLimiter.take(userId)
        if (retryAfter !== undefined) {
          set.headers['retry-after'] = String(retryAfter)
          throw new ApiError(429, 'rate_limited', 'Too many attempts. Try again later.')
        }

        await changePassword(db, {
          userId,
          sessionId: auth.session.id,
          currentPassword: body.current_password,
          newPassword: body.new_password,
        })

        passwordLimiter.refund(userId)
        set.status = 204
      },
      {
        session: 'password-change',
        body: t.Object({
          current_password: t.String({ minLength: 1, maxLength: MAX_PASSWORD_LENGTH }),
          new_password: t.String(),
          confirm_password: t.String(),
        }),
      },
    )
}
