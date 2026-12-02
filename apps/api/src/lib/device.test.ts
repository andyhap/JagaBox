// No database: the guard runs against a fake client, so these tests always run.
import { describe, expect, test } from 'bun:test'
import { createApp } from '../app'
import type { PrismaClient } from '../generated/prisma/client'
import { componentStatus, formatDeviceId } from '../services/device-registry'
import { deviceGuard, deviceTokenFrom } from './device-guard'
import type { DeviceRequirement } from './device-guard'
import { generateDeviceToken, hashDeviceToken, isDeviceToken } from './device-token'
import type { ErrorBody } from './errors'
import { generateSessionToken, isSessionToken } from './session-token'

describe('device tokens', () => {
  test('have the jbx_dev_ prefix and 32 random bytes in base64url', () => {
    const token = generateDeviceToken()
    expect(token).toHaveLength(51)
    expect(token).toMatch(/^jbx_dev_[A-Za-z0-9_-]{43}$/)
    expect(isDeviceToken(token)).toBe(true)
    expect(generateDeviceToken()).not.toBe(token)
  })

  test('reject anything else, including a session token', () => {
    const body = generateDeviceToken().slice(8)
    for (const value of [undefined, null, 42, '', body, `jbx_dev_${body}x`, `jbx_dev_${body.slice(1)}=`, `JBX_DEV_${body}`]) {
      expect(isDeviceToken(value)).toBe(false)
    }
    expect(isDeviceToken(generateSessionToken())).toBe(false)
    expect(isSessionToken(generateDeviceToken())).toBe(false)
  })

  test('are stored as a SHA-256 hex digest that never contains the token', () => {
    const token = generateDeviceToken()
    const hash = hashDeviceToken(token)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hashDeviceToken(token)).toBe(hash)
    expect(hash).not.toContain(token.slice(8))
  })
})

describe('deviceTokenFrom', () => {
  const token = generateDeviceToken()

  test('reads only a single Bearer credential', () => {
    expect(deviceTokenFrom(`Bearer ${token}`)).toBe(token)
    expect(deviceTokenFrom(`bearer ${token}`)).toBe(token)
  })

  test('returns nothing for a missing or malformed header', () => {
    for (const header of [undefined, '', 'Bearer', 'Bearer ', `Basic ${token}`, `Bearer ${token} extra`, `Bearer  ${token}`, token]) {
      expect(deviceTokenFrom(header)).toBeUndefined()
    }
  })
})

describe('Device ID and component status', () => {
  test('formats the Device ID with four digits', () => {
    expect(formatDeviceId(1)).toBe('JB-SAFE-0001')
    expect(formatDeviceId(42)).toBe('JB-SAFE-0042')
    expect(formatDeviceId(9999)).toBe('JB-SAFE-9999')
  })

  test('is not connected without a key or a heartbeat, and Offline after 90 s', () => {
    const now = new Date('2026-11-30T10:00:00Z')
    const ago = (seconds: number) => new Date(now.getTime() - seconds * 1000)
    expect(componentStatus(false, 'online', ago(5), now)).toBe('not_connected')
    expect(componentStatus(true, 'online', null, now)).toBe('not_connected')
    expect(componentStatus(true, 'online', ago(5), now)).toBe('online')
    expect(componentStatus(true, 'online', ago(90), now)).toBe('online')
    expect(componentStatus(true, 'online', ago(91), now)).toBe('offline')
    // The sweep may not have run yet; the 90 s rule still decides.
    expect(componentStatus(true, 'offline', ago(5), now)).toBe('online')
  })

  test('is not connected after a Revoke, until the next key sends a heartbeat', () => {
    const now = new Date('2026-11-30T10:00:00Z')
    expect(componentStatus(true, 'not_connected', new Date(now.getTime() - 5000), now)).toBe('not_connected')
    expect(componentStatus(true, 'not_connected', new Date(now.getTime() - 500_000), now)).toBe('not_connected')
  })
})

describe('device guard', () => {
  const validToken = generateDeviceToken()
  const component = { id: '00000000-0000-4000-8000-000000000001', kind: 'esp32' as const }

  const setup = (requirement: DeviceRequirement = true) => {
    let clock = Date.now()
    const lookups: unknown[] = []
    const db = {
      deviceKey: {
        findFirst: async (args: { where: { tokenHash: string } }) => {
          lookups.push(args)
          return args.where.tokenHash === hashDeviceToken(validToken)
            ? { component: { ...component, smartSafe: { id: 'safe', number: 1 } } }
            : null
        },
      },
    } as unknown as PrismaClient
    const app = createApp()
      .use(deviceGuard({ db, trustedProxyIpHeader: 'x-forwarded-for', now: () => clock }))
      .get('/probe', ({ device }) => ({ kind: device.component.kind }), { device: requirement })
    const call = (authorization?: string, ip = '203.0.113.1') =>
      app.handle(
        new Request('http://localhost/probe', {
          headers: { 'x-forwarded-for': ip, ...(authorization !== undefined && { authorization }) },
        }),
      )
    return { call, lookups, advance: (ms: number) => (clock += ms) }
  }

  const errorOf = async (response: Response) => ((await response.json()) as ErrorBody).error

  test('accepts a known token', async () => {
    const { call } = setup()
    const response = await call(`Bearer ${validToken}`)
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ kind: 'esp32' })
  })

  test('gives the same 401 for a missing, malformed, or unknown token, without a lookup for a malformed one', async () => {
    const { call, lookups } = setup()
    const bodies = []
    for (const header of [undefined, 'Bearer nope', `Basic ${validToken}`, `Bearer ${generateDeviceToken()}`]) {
      const response = await call(header)
      expect(response.status).toBe(401)
      bodies.push(await response.text())
    }
    expect(new Set(bodies).size).toBe(1)
    expect(JSON.parse(bodies[0] ?? '')).toEqual({ error: { code: 'unauthenticated', message: 'Authentication failed.' } })
    expect(lookups).toHaveLength(1)
  })

  test('limits failures per IP before any lookup, and leaves other IPs alone', async () => {
    const { call, lookups, advance } = setup()
    const unknown = `Bearer ${generateDeviceToken()}`
    for (let attempt = 0; attempt < 30; attempt += 1) expect((await call(unknown)).status).toBe(401)
    const lookupsBefore = lookups.length

    const limited = await call(`Bearer ${validToken}`)
    expect(limited.status).toBe(429)
    expect(limited.headers.get('retry-after')).toBe('900')
    expect((await errorOf(limited)).code).toBe('rate_limited')
    expect(lookups).toHaveLength(lookupsBefore)

    expect((await call(`Bearer ${validToken}`, '203.0.113.2')).status).toBe(200)
    advance(15 * 60 * 1000)
    expect((await call(`Bearer ${validToken}`)).status).toBe(200)
  })

  test('successful requests do not use up the failure budget', async () => {
    const { call } = setup()
    for (let attempt = 0; attempt < 40; attempt += 1) expect((await call(`Bearer ${validToken}`)).status).toBe(200)
  })

  test('limits each board to 120 requests a minute', async () => {
    const { call, advance } = setup()
    for (let attempt = 0; attempt < 120; attempt += 1) expect((await call(`Bearer ${validToken}`)).status).toBe(200)
    const limited = await call(`Bearer ${validToken}`, '203.0.113.9')
    expect(limited.status).toBe(429)
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0)
    advance(60 * 1000)
    expect((await call(`Bearer ${validToken}`)).status).toBe(200)
  })

  test('refuses a board of another kind when the route names one', async () => {
    expect((await setup('esp32').call(`Bearer ${validToken}`)).status).toBe(200)
    const response = await setup('esp32_cam').call(`Bearer ${validToken}`)
    expect(response.status).toBe(403)
    expect((await errorOf(response)).code).toBe('forbidden')
  })
})
