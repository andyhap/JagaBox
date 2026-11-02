import { Elysia, t } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import { emailError, MAX_EMAIL_LENGTH, nameError, normalizeEmail } from '../lib/accounts'
import { ApiError, validationError } from '../lib/errors'
import { MailDeliveryError } from '../lib/mailer'
import type { RecoveryMailer } from '../lib/mailer'
import { passwordError } from '../lib/password'
import { AttemptLimiter } from '../lib/rate-limit'
import { assertJsonRequest, clientIpOf } from '../lib/request'
import { issueRecoveryCode, resetPassword, verifyRecoveryCode } from '../services/recovery'

const RESEND_COOLDOWN_SECONDS = 60
const REQUEST_WINDOW_MS = 60 * 60 * 1000
const MAX_REQUESTS_PER_WINDOW = 5
const VERIFY_WINDOW_MS = 15 * 60 * 1000
const MAX_VERIFY_ATTEMPTS_PER_IP = 20

export type BackgroundTask = () => Promise<void>

export type RecoveryRoutesOptions = {
  db: PrismaClient
  mailer: RecoveryMailer
  trustedProxyIpHeader?: string
  /** Tests replace this to wait for the task. The default never delays the response. */
  runInBackground?: (task: BackgroundTask) => void
  now?: () => number
}

function logDeliveryFailure(error: unknown) {
  const detail = error instanceof MailDeliveryError ? error.message : error instanceof Error ? error.name : typeof error
  console.error(`Password recovery email failed: ${detail}`)
}

export function runDetached(task: BackgroundTask) {
  task().catch(logDeliveryFailure)
}

export function recoveryRoutes({
  db,
  mailer,
  trustedProxyIpHeader,
  runInBackground = runDetached,
  now,
}: RecoveryRoutesOptions) {
  const cooldown = new AttemptLimiter(1, RESEND_COOLDOWN_SECONDS * 1000, now)
  const emailLimiter = new AttemptLimiter(MAX_REQUESTS_PER_WINDOW, REQUEST_WINDOW_MS, now)
  const requestIpLimiter = new AttemptLimiter(MAX_REQUESTS_PER_WINDOW, REQUEST_WINDOW_MS, now)
  const verifyIpLimiter = new AttemptLimiter(MAX_VERIFY_ATTEMPTS_PER_IP, VERIFY_WINDOW_MS, now)

  return new Elysia({ prefix: '/api/v1/auth/password-recovery' })
    .onAfterHandle(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .post(
      '/request-code',
      ({ body, request, server, set }) => {
        const problems = { name: nameError(body.name), email: emailError(body.email) }
        if (problems.name) throw validationError({ name: problems.name })
        if (problems.email) throw validationError({ email: problems.email })

        // Every request counts, registered or not, so a 429 reveals nothing about the account.
        const email = normalizeEmail(body.email)
        const ip = clientIpOf(request, server?.requestIP(request)?.address, trustedProxyIpHeader)
        const retryAfter = cooldown.take(email) ?? emailLimiter.take(email) ?? requestIpLimiter.take(ip)
        if (retryAfter !== undefined) {
          set.headers['retry-after'] = String(retryAfter)
          throw new ApiError(429, 'rate_limited', 'Too many code requests. Try again later.')
        }

        runInBackground(() => issueRecoveryCode(db, mailer, body))

        set.status = 202
        return { resend_after_seconds: RESEND_COOLDOWN_SECONDS }
      },
      {
        parse: 'json',
        beforeHandle: ({ request }) => assertJsonRequest(request),
        body: t.Object({ name: t.String(), email: t.String() }),
      },
    )
    .post(
      '/verify-code',
      async ({ body, request, server, set }) => {
        const ip = clientIpOf(request, server?.requestIP(request)?.address, trustedProxyIpHeader)
        const retryAfter = verifyIpLimiter.take(ip)
        if (retryAfter !== undefined) {
          set.headers['retry-after'] = String(retryAfter)
          throw new ApiError(429, 'rate_limited', 'Too many attempts. Try again later.')
        }

        const grant = await verifyRecoveryCode(db, body)
        if (!grant) {
          throw new ApiError(422, 'invalid_code', 'The code is incorrect or has expired.', {
            code: 'The code is incorrect or has expired. Request a new code if needed.',
          })
        }
        return { recovery_grant: grant }
      },
      {
        parse: 'json',
        beforeHandle: ({ request }) => assertJsonRequest(request),
        body: t.Object({
          email: t.String({ minLength: 1, maxLength: MAX_EMAIL_LENGTH }),
          code: t.String({ pattern: '^[0-9]{6}$' }),
        }),
      },
    )
    .post(
      '/reset',
      async ({ body, set }) => {
        const problem = passwordError(body.new_password)
        if (problem) throw validationError({ new_password: problem })
        if (body.confirm_password !== body.new_password) {
          throw validationError({ confirm_password: 'The passwords do not match.' })
        }

        const changed = await resetPassword(db, { grant: body.recovery_grant, newPassword: body.new_password })
        if (!changed) {
          throw new ApiError(422, 'invalid_grant', 'This recovery has expired. Start again from the beginning.')
        }
        set.status = 204
      },
      {
        parse: 'json',
        beforeHandle: ({ request }) => assertJsonRequest(request),
        body: t.Object({
          recovery_grant: t.String(),
          new_password: t.String(),
          confirm_password: t.String(),
        }),
      },
    )
}
