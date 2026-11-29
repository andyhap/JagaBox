import { Elysia, t } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import { ApiError } from '../lib/errors'
import { MAX_PASSWORD_LENGTH } from '../lib/password'
import { AttemptLimiter } from '../lib/rate-limit'
import { sessionGuard } from '../lib/session-guard'
import {
  confirmPassword,
  createDeviceKey,
  getDeviceConnection,
  registerSmartSafe,
  revokeDeviceKey,
  rotateDeviceKey,
} from '../services/device-registry'

const PASSWORD_WINDOW_MS = 15 * 60 * 1000
const MAX_PASSWORD_ATTEMPTS = 5

export type DeviceConnectionRoutesOptions = {
  db: PrismaClient
  now?: () => number
}

const keyRouteOptions = {
  session: 'master',
  params: t.Object({ kind: t.Union([t.Literal('esp32'), t.Literal('esp32_cam')]) }),
  body: t.Object({ current_password: t.String({ minLength: 1, maxLength: MAX_PASSWORD_LENGTH }) }),
} as const

// Settings / Device Connection (docs/system-design/device-communication.md, section 4.3).
// A Member reads the status; registering and every Device Key action are Master only.
export function deviceConnectionRoutes({ db, now = Date.now }: DeviceConnectionRoutesOptions) {
  const passwordLimiter = new AttemptLimiter(MAX_PASSWORD_ATTEMPTS, PASSWORD_WINDOW_MS, now)

  // Same limit as a password change: stops a stolen session from guessing the password.
  const confirmMasterPassword = async (
    userId: string,
    password: string,
    set: { headers: Record<string, string | number> },
  ) => {
    const retryAfter = passwordLimiter.take(userId)
    if (retryAfter !== undefined) {
      set.headers['retry-after'] = String(retryAfter)
      throw new ApiError(429, 'rate_limited', 'Too many attempts. Try again later.')
    }
    await confirmPassword(db, userId, password)
    passwordLimiter.refund(userId)
  }

  return new Elysia({ prefix: '/api/v1/settings/device-connection' })
    .use(sessionGuard(db))
    .onAfterHandle(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .get(
      '/',
      ({ auth }) =>
        getDeviceConnection(db, {
          includeProvisioning: auth.session.user.role === 'master',
          now: new Date(now()),
        }),
      { session: 'active' },
    )
    .post(
      '/smart-safe',
      async ({ auth, set }) => {
        const connection = await registerSmartSafe(db, auth.session.user.id, new Date(now()))
        set.status = 201
        return connection
      },
      { session: 'master' },
    )
    .post(
      '/components/:kind/key',
      async ({ auth, params, body, set }) => {
        const userId = auth.session.user.id
        await confirmMasterPassword(userId, body.current_password, set)
        const issued = await createDeviceKey(db, userId, params.kind, new Date(now()))
        set.status = 201
        return issued
      },
      keyRouteOptions,
    )
    .post(
      '/components/:kind/key/rotate',
      async ({ auth, params, body, set }) => {
        const userId = auth.session.user.id
        await confirmMasterPassword(userId, body.current_password, set)
        return rotateDeviceKey(db, userId, params.kind, new Date(now()))
      },
      keyRouteOptions,
    )
    .post(
      '/components/:kind/key/revoke',
      async ({ auth, params, body, set }) => {
        const userId = auth.session.user.id
        await confirmMasterPassword(userId, body.current_password, set)
        await revokeDeviceKey(db, userId, params.kind, new Date(now()))
        set.status = 204
      },
      keyRouteOptions,
    )
}
