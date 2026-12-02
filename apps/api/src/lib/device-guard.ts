import { Elysia } from 'elysia'
import type { DeviceComponentKind, PrismaClient } from '../generated/prisma/client'
import { findDeviceByToken } from '../services/device-registry'
import type { AuthenticatedDevice } from '../services/device-registry'
import { ApiError } from './errors'
import { AttemptLimiter } from './rate-limit'
import { clientIpOf } from './request'

const FAILURE_WINDOW_MS = 15 * 60 * 1000
const MAX_FAILURES_PER_IP = 30
const REQUEST_WINDOW_MS = 60 * 1000
const MAX_REQUESTS_PER_DEVICE = 120

export type DeviceGuardOptions = {
  db: PrismaClient
  /** Set only behind a reverse proxy that overwrites this header. */
  trustedProxyIpHeader?: string
  now?: () => number
}

/** `true` admits either board; a kind admits only that board. */
export type DeviceRequirement = true | DeviceComponentKind

// One message for a missing, malformed, unknown, or revoked token, so a caller learns nothing.
const unauthenticated = () => new ApiError(401, 'unauthenticated', 'Authentication failed.')

/**
 * Only `Authorization: Bearer <token>` is read. Cookies are ignored, so a signed-in
 * browser cannot reach a device route, and the token is never logged or echoed.
 */
export function deviceTokenFrom(authorization: string | undefined): string | undefined {
  if (authorization === undefined) return undefined
  const [scheme, token, extra] = authorization.split(' ')
  if (scheme?.toLowerCase() !== 'bearer' || !token || extra !== undefined) return undefined
  return token
}

export function deviceGuard({ db, trustedProxyIpHeader, now }: DeviceGuardOptions) {
  const failureLimiter = new AttemptLimiter(MAX_FAILURES_PER_IP, FAILURE_WINDOW_MS, now)
  const requestLimiter = new AttemptLimiter(MAX_REQUESTS_PER_DEVICE, REQUEST_WINDOW_MS, now)

  const rateLimited = (set: { headers: Record<string, string | number> }, retryAfter: number) => {
    set.headers['retry-after'] = String(retryAfter)
    return new ApiError(429, 'rate_limited', 'Too many requests. Try again later.')
  }

  return new Elysia({ name: 'device-guard' }).macro({
    device: (requirement: DeviceRequirement) => ({
      async resolve({ headers, request, server, set }): Promise<{ device: AuthenticatedDevice }> {
        // Counted before the hash and lookup, then refunded on success, so only failures
        // add up and parallel guesses cannot pass the limit.
        const ip = clientIpOf(request, server?.requestIP(request)?.address, trustedProxyIpHeader)
        const failureWait = failureLimiter.take(ip)
        if (failureWait !== undefined) throw rateLimited(set, failureWait)

        // Read on every request, without a cache, so a revoked key stops working at once.
        const device = await findDeviceByToken(db, deviceTokenFrom(headers.authorization))
        if (!device) throw unauthenticated()
        failureLimiter.refund(ip)

        const requestWait = requestLimiter.take(device.component.id)
        if (requestWait !== undefined) throw rateLimited(set, requestWait)

        if (requirement !== true && device.component.kind !== requirement) {
          throw new ApiError(403, 'forbidden', 'This board cannot use this route.')
        }

        return { device }
      },
    }),
  })
}
