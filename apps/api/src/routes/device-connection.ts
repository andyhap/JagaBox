import { Elysia, t } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import { ApiError, validationError } from '../lib/errors'
import { MAX_PASSWORD_LENGTH } from '../lib/password'
import { AttemptLimiter } from '../lib/rate-limit'
import { SAFE_PIN_PATTERN } from '../lib/safe-pin'
import type { SecretBox } from '../lib/secret-box'
import { sessionGuard } from '../lib/session-guard'
import {
  confirmPassword,
  createDeviceKey,
  deregisterSmartSafe,
  getDeviceConnection,
  registerSmartSafe,
  revokeDeviceKey,
  rotateDeviceKey,
} from '../services/device-registry'
import { resetSafePin, setSafePin } from '../services/safe-pin'

const PASSWORD_WINDOW_MS = 15 * 60 * 1000
const MAX_PASSWORD_ATTEMPTS = 5

export type DeviceConnectionRoutesOptions = {
  db: PrismaClient
  /** Seals the Safe PIN verifier (purpose `safe-pin-verifier`). */
  pinSecrets: SecretBox
  now?: () => number
}

const currentPassword = t.String({ minLength: 1, maxLength: MAX_PASSWORD_LENGTH })

const keyRouteOptions = {
  session: 'master',
  params: t.Object({ kind: t.Union([t.Literal('esp32'), t.Literal('esp32_cam')]) }),
  body: t.Object({ current_password: currentPassword }),
} as const

// The PIN is checked by pattern only; validation messages name the rule, never the value.
const safePinBody = t.Object({
  pin: t.String({ pattern: SAFE_PIN_PATTERN }),
  confirm_pin: t.String({ pattern: SAFE_PIN_PATTERN }),
  current_password: currentPassword,
})

// Settings / Device Connection (docs/system-design/device-communication.md, section 4.3).
// A Member reads the status; registering and every Device Key action are Master only.
export function deviceConnectionRoutes({ db, pinSecrets, now = Date.now }: DeviceConnectionRoutesOptions) {
  const passwordLimiter = new AttemptLimiter(MAX_PASSWORD_ATTEMPTS, PASSWORD_WINDOW_MS, now)

  // Same limit as a password change: stops a stolen session from guessing the password.
  // Shared by the Device Key and Safe PIN routes.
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
    // JB-014: the password and the Device ID typed again, for an action that cannot be undone.
    .post(
      '/smart-safe/deregister',
      async ({ auth, body, set }) => {
        const userId = auth.session.user.id
        await confirmMasterPassword(userId, body.current_password, set)
        return deregisterSmartSafe(db, userId, body.device_id, new Date(now()))
      },
      {
        session: 'master',
        body: t.Object({ device_id: t.String({ minLength: 1, maxLength: 32 }), current_password: currentPassword }),
      },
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
    .put(
      '/safe-pin',
      async ({ auth, body, set }) => {
        if (body.confirm_pin !== body.pin) throw validationError({ confirm_pin: 'The PINs do not match.' })
        const userId = auth.session.user.id
        await confirmMasterPassword(userId, body.current_password, set)
        return setSafePin(db, pinSecrets, userId, body.pin, new Date(now()))
      },
      { session: 'master', body: safePinBody },
    )
    // JB-013: back to the firmware PIN, with the password asked again like a save.
    .post(
      '/safe-pin/reset',
      async ({ auth, body, set }) => {
        const userId = auth.session.user.id
        await confirmMasterPassword(userId, body.current_password, set)
        return resetSafePin(db, userId, new Date(now()))
      },
      { session: 'master', body: t.Object({ current_password: currentPassword }) },
    )
}
