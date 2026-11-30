// Runs against a real PostgreSQL database. See the note at the top of auth.test.ts.
// Covers Settings / Device Connection and the device routes that use its keys.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import { hashDeviceToken } from '../lib/device-token'
import type { ErrorBody } from '../lib/errors'
import { EvidenceStore } from '../lib/evidence-store'
import { hashPassword } from '../lib/password'
import { createSecretBox } from '../lib/secret-box'
import { SESSION_COOKIE } from '../lib/session-guard'
import type { DeviceConnection } from '../services/device-registry'
import { NotificationService } from '../services/notifications'
import { authRoutes } from './auth'
import { deviceRoutes } from './device'
import { deviceConnectionRoutes } from './device-connection'
import { profileRoutes } from './profile'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

type Credentials = { headers: Record<string, string>; userId: string }
type IssuedKey = { key: { kind: string; device_key: string; created_at: string } }

describe.skipIf(!usableDatabase)('device connection routes', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const password = 'correct horse battery'
  const passwordHash = hashPassword(password)

  let clock = Date.now()

  // Telegram is never configured here, so nothing is queued or sent.
  const notifications = new NotificationService({
    db,
    secrets: createSecretBox(new Uint8Array(32).fill(5), 'telegram-bot-token'),
    telegram: {
      getMe: async () => ({ ok: true, value: { username: null } }),
      sendMessage: async () => ({ ok: true, value: { messageId: 1 } }),
      sendPhoto: async () => ({ ok: true, value: { messageId: 1 } }),
    },
    now: () => clock,
  })

  const buildApp = () =>
    createApp()
      .use(authRoutes({ db, secureCookies: true, now: () => clock }))
      .use(profileRoutes({ db, now: () => clock }))
      .use(deviceConnectionRoutes({ db, now: () => clock }))
      .use(deviceRoutes({ db, notifications, evidence: new EvidenceStore(join(tmpdir(), 'jagabox-unused-evidence')), trustedProxyIpHeader: 'x-forwarded-for', now: () => clock }))

  let app = buildApp()

  const call = (method: string, path: string, headers: Record<string, string> = {}, body?: unknown) =>
    app.handle(
      new Request(`http://localhost/api/v1${path}`, {
        method,
        headers: { ...(body !== undefined && { 'content-type': 'application/json' }), ...headers },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      }),
    )

  const errorOf = async (response: Response) => ((await response.json()) as ErrorBody).error

  const createUser = async (email: string, role: 'master' | 'member') =>
    db.user.create({ data: { name: 'Test User', email, passwordHash: await passwordHash, role } })

  const signInAs = async (email: string, role: 'master' | 'member'): Promise<Credentials> => {
    await createUser(email, role)
    const response = await call('POST', '/auth/login', {}, { email, password })
    const body = (await response.json()) as { csrf_token: string; user: { id: string } }
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith(`${SESSION_COOKIE}=`)) ?? ''
    return { headers: { cookie: cookie.split(';')[0] ?? '', 'x-csrf-token': body.csrf_token }, userId: body.user.id }
  }

  const bearerSessionFor = async (email: string, role: 'master' | 'member') => {
    await createUser(email, role)
    const response = await call('POST', '/auth/login', {}, { email, password, client_type: 'android' })
    return ((await response.json()) as { token: string }).token
  }

  const PAGE = '/settings/device-connection'
  const read = (headers: Record<string, string>) => call('GET', PAGE, headers)
  const register = (headers: Record<string, string>) => call('POST', `${PAGE}/smart-safe`, headers)
  const keyAction = (
    headers: Record<string, string>,
    kind: string,
    action: '' | '/rotate' | '/revoke',
    currentPassword = password,
  ) => call('POST', `${PAGE}/components/${kind}/key${action}`, headers, { current_password: currentPassword })

  const whoami = (authorization?: string, ip = '198.51.100.1') =>
    call('GET', '/device/whoami', { 'x-forwarded-for': ip, ...(authorization !== undefined && { authorization }) })

  const issue = async (headers: Record<string, string>, kind: string) =>
    ((await (await keyAction(headers, kind, '')).json()) as IssuedKey).key.device_key

  const clearTables = async () => {
    await db.evidencePhoto.deleteMany()
    await db.telemetryReading.deleteMany()
    await db.deviceEvent.deleteMany()
    await db.notificationDelivery.deleteMany()
    await db.deviceKey.deleteMany()
    await db.deviceComponent.deleteMany()
    await db.smartSafe.deleteMany()
    // Keeps the Device ID predictable and far from the JB-SAFE-9999 limit across runs.
    // setval needs only the UPDATE grant the application role has on sequences.
    await db.$executeRaw`SELECT setval('smart_safes_number_seq', 1, false)`
    await db.accountAuditLog.deleteMany()
    await db.session.deleteMany()
    await db.user.updateMany({ data: { createdByUserId: null } })
    await db.user.deleteMany()
  }

  beforeEach(async () => {
    await clearTables()
    clock = Date.now()
    app = buildApp()
  })

  afterAll(async () => {
    await clearTables()
    await db.$disconnect()
  })

  describe('registration', () => {
    test('starts with no SmartSafe', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const response = await read(headers)

      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await response.json()).toEqual({
        smart_safe: null,
        components: [],
        diagnostics: {
          last_telemetry_at: null,
          sensors_reporting: null,
          device_clock_synced: null,
          last_photo_at: null,
          last_photo_failed_at: null,
        },
        provisioning: [],
      })
    })

    test('the Master registers the SmartSafe with both boards, once', async () => {
      const { headers, userId } = await signInAs('master@example.com', 'master')
      const response = await register(headers)
      const body = (await response.json()) as DeviceConnection

      expect(response.status).toBe(201)
      expect(body.smart_safe).toMatchObject({
        device_id: 'JB-SAFE-0001',
        name: 'SmartSafe',
        registration_status: 'inactive',
        last_sync_at: null,
      })
      expect(body.components.map(({ kind, status }) => ({ kind, status }))).toEqual([
        { kind: 'esp32', status: 'not_connected' },
        { kind: 'esp32_cam', status: 'not_connected' },
      ])
      expect(body.provisioning).toEqual([
        { kind: 'esp32', key_configured: false, key_created_at: null },
        { kind: 'esp32_cam', key_configured: false, key_created_at: null },
      ])

      const audit = await db.accountAuditLog.findFirstOrThrow({ where: { action: 'device.registered' } })
      expect(audit).toMatchObject({ actorUserId: userId, targetUserId: userId })
      expect(audit.metadata).toEqual({ device_id: 'JB-SAFE-0001' })

      const again = await register(headers)
      expect(again.status).toBe(409)
      expect((await errorOf(again)).code).toBe('already_registered')
      expect(await db.smartSafe.count()).toBe(1)
    })

    test('two parallel registrations leave one SmartSafe', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const statuses = (await Promise.all([register(headers), register(headers)])).map((response) => response.status)

      expect(statuses.sort()).toEqual([201, 409])
      expect(await db.smartSafe.count()).toBe(1)
      expect(await db.deviceComponent.count()).toBe(2)
    })

    test('a Member cannot register', async () => {
      const { headers } = await signInAs('member@example.com', 'member')
      expect((await register(headers)).status).toBe(403)
    })

    test('a cookie request without the CSRF token is refused', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const response = await register({ cookie: headers.cookie ?? '' })
      expect(response.status).toBe(403)
      expect((await errorOf(response)).code).toBe('csrf_failed')
    })

    test('the page needs a session', async () => {
      expect((await call('GET', PAGE)).status).toBe(401)
    })
  })

  describe('status', () => {
    test('a Member sees the status without any provisioning detail', async () => {
      const master = await signInAs('master@example.com', 'master')
      await register(master.headers)
      await issue(master.headers, 'esp32')
      const member = await signInAs('member@example.com', 'member')

      const response = await read(member.headers)
      const text = await response.text()
      const body = JSON.parse(text) as DeviceConnection

      expect(response.status).toBe(200)
      expect(body.smart_safe?.registration_status).toBe('active')
      expect(body.components).toHaveLength(2)
      expect('provisioning' in body).toBe(false)
      expect(text).not.toContain('key')
      // Device Diagnostics is shown to a Member too (device-communication.md, section 4.3).
      expect(body.diagnostics).toEqual({
        last_telemetry_at: null,
        sensors_reporting: null,
        device_clock_synced: null,
        last_photo_at: null,
        last_photo_failed_at: null,
      })
    })

    test('Active follows the ESP32 Controller key only', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      await issue(headers, 'esp32_cam')
      expect(((await (await read(headers)).json()) as DeviceConnection).smart_safe?.registration_status).toBe('inactive')

      await issue(headers, 'esp32')
      expect(((await (await read(headers)).json()) as DeviceConnection).smart_safe?.registration_status).toBe('active')

      await keyAction(headers, 'esp32', '/revoke')
      expect(((await (await read(headers)).json()) as DeviceConnection).smart_safe?.registration_status).toBe('inactive')
    })

    test('a board is not connected, Online, or Offline after 90 s', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const lastSeen = new Date(clock - 30 * 1000)
      await db.deviceComponent.updateMany({
        data: { lastSeenAt: lastSeen, firmwareVersion: '1.0.0', rssiDbm: -61, connectivity: 'online' },
      })

      const statusOf = async (kind: string) => {
        const body = (await (await read(headers)).json()) as DeviceConnection
        return body.components.find((component) => component.kind === kind)
      }

      // A heartbeat without a key is still not connected.
      expect((await statusOf('esp32'))?.status).toBe('not_connected')

      await issue(headers, 'esp32')
      expect(await statusOf('esp32')).toEqual({
        kind: 'esp32',
        status: 'online',
        last_seen_at: lastSeen.toISOString(),
        firmware_version: '1.0.0',
        rssi_dbm: -61,
      })

      clock += 61 * 1000
      expect((await statusOf('esp32'))?.status).toBe('offline')

      // The camera has a key but never sent a heartbeat.
      await db.deviceComponent.updateMany({ where: { kind: 'esp32_cam' }, data: { lastSeenAt: null } })
      await issue(headers, 'esp32_cam')
      expect((await statusOf('esp32_cam'))?.status).toBe('not_connected')
    })

    test('Last Sync follows the ESP32 Controller, not the camera', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const older = new Date(clock - 120 * 1000)
      const newer = new Date(clock - 10 * 1000)
      await db.deviceComponent.updateMany({ where: { kind: 'esp32' }, data: { lastSeenAt: older } })
      await db.deviceComponent.updateMany({ where: { kind: 'esp32_cam' }, data: { lastSeenAt: newer } })

      const body = (await (await read(headers)).json()) as DeviceConnection
      expect(body.smart_safe?.last_sync_at).toBe(older.toISOString())
    })
  })

  describe('Device Keys', () => {
    test('Create returns the key once and stores only its hash', async () => {
      const { headers, userId } = await signInAs('master@example.com', 'master')
      await register(headers)

      const response = await keyAction(headers, 'esp32', '')
      const body = (await response.json()) as IssuedKey

      expect(response.status).toBe(201)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(body.key.kind).toBe('esp32')
      expect(body.key.device_key).toMatch(/^jbx_dev_[A-Za-z0-9_-]{43}$/)

      const stored = await db.deviceKey.findFirstOrThrow()
      expect(stored.tokenHash).toBe(hashDeviceToken(body.key.device_key))
      expect(JSON.stringify(stored)).not.toContain(body.key.device_key)

      const audit = await db.accountAuditLog.findFirstOrThrow({ where: { action: 'device.key_created' } })
      expect(audit).toMatchObject({ actorUserId: userId, targetUserId: userId, metadata: { component: 'esp32' } })

      const page = (await (await read(headers)).json()) as DeviceConnection
      expect(page.provisioning?.[0]).toEqual({ kind: 'esp32', key_configured: true, key_created_at: body.key.created_at })
      expect(JSON.stringify(page)).not.toContain(body.key.device_key)
    })

    test('Create refuses a second active key and an unregistered SmartSafe', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const unregistered = await keyAction(headers, 'esp32', '')
      expect(unregistered.status).toBe(409)
      expect((await errorOf(unregistered)).code).toBe('not_registered')

      await register(headers)
      await issue(headers, 'esp32')
      const second = await keyAction(headers, 'esp32', '')
      expect(second.status).toBe(409)
      expect((await errorOf(second)).code).toBe('key_exists')
      expect(await db.deviceKey.count()).toBe(1)
    })

    test('parallel Creates leave one active key', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const responses = await Promise.all([keyAction(headers, 'esp32', ''), keyAction(headers, 'esp32', '')])

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409])
      expect(await db.deviceKey.count({ where: { revokedAt: null } })).toBe(1)
    })

    test('Rotate replaces the key: the old one stops at once', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const oldKey = await issue(headers, 'esp32')
      expect((await whoami(`Bearer ${oldKey}`)).status).toBe(200)

      const response = await keyAction(headers, 'esp32', '/rotate')
      const body = (await response.json()) as IssuedKey

      expect(response.status).toBe(200)
      expect(body.key.device_key).not.toBe(oldKey)
      expect((await whoami(`Bearer ${oldKey}`)).status).toBe(401)
      expect((await whoami(`Bearer ${body.key.device_key}`)).status).toBe(200)
      expect(await db.deviceKey.count()).toBe(2)
      expect(await db.deviceKey.count({ where: { revokedAt: null } })).toBe(1)
      expect(await db.accountAuditLog.count({ where: { action: 'device.key_rotated' } })).toBe(1)
    })

    test('Revoke stops the board at once', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const key = await issue(headers, 'esp32_cam')

      const response = await keyAction(headers, 'esp32_cam', '/revoke')
      expect(response.status).toBe(204)
      expect((await whoami(`Bearer ${key}`)).status).toBe(401)
      expect(await db.accountAuditLog.count({ where: { action: 'device.key_revoked' } })).toBe(1)

      // Replacing a board is revoke, then create.
      expect((await keyAction(headers, 'esp32_cam', '')).status).toBe(201)
    })

    test('Rotate and Revoke need an active key', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      for (const action of ['/rotate', '/revoke'] as const) {
        const response = await keyAction(headers, 'esp32', action)
        expect(response.status).toBe(409)
        expect((await errorOf(response)).code).toBe('no_active_key')
      }
    })

    test('a wrong password changes nothing', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      await issue(headers, 'esp32')

      for (const action of ['', '/rotate', '/revoke'] as const) {
        const response = await keyAction(headers, 'esp32', action, 'wrong password!!')
        expect(response.status).toBe(422)
        expect(await errorOf(response)).toEqual({
          code: 'validation_failed',
          message: 'Check the submitted values.',
          fields: { current_password: 'The current password is incorrect.' },
        })
      }
      expect(await db.deviceKey.count()).toBe(1)
      expect(await db.deviceKey.count({ where: { revokedAt: null } })).toBe(1)
    })

    test('password guesses are limited to 5 per 15 minutes, and a success refunds one', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)

      for (let attempt = 0; attempt < 4; attempt += 1) {
        expect((await keyAction(headers, 'esp32', '', 'wrong password!!')).status).toBe(422)
      }
      expect((await keyAction(headers, 'esp32', '')).status).toBe(201)
      expect((await keyAction(headers, 'esp32', '/rotate', 'wrong password!!')).status).toBe(422)

      const limited = await keyAction(headers, 'esp32', '/rotate')
      expect(limited.status).toBe(429)
      expect(limited.headers.get('retry-after')).toBeString()
      expect((await errorOf(limited)).code).toBe('rate_limited')

      clock += 15 * 60 * 1000
      expect((await keyAction(headers, 'esp32', '/rotate')).status).toBe(200)
    })

    test('a Member cannot touch a key', async () => {
      const master = await signInAs('master@example.com', 'master')
      await register(master.headers)
      const member = await signInAs('member@example.com', 'member')
      for (const action of ['', '/rotate', '/revoke'] as const) {
        expect((await keyAction(member.headers, 'esp32', action)).status).toBe(403)
      }
    })

    test('an unknown component kind is a validation error', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const response = await keyAction(headers, 'esp8266', '')
      expect(response.status).toBe(422)
      expect((await errorOf(response)).fields).toHaveProperty('kind')
    })

    test('audit entries never hold a key or its hash', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const first = await issue(headers, 'esp32')
      const rotated = ((await (await keyAction(headers, 'esp32', '/rotate')).json()) as IssuedKey).key.device_key
      await keyAction(headers, 'esp32', '/revoke')

      const audit = JSON.stringify(await db.accountAuditLog.findMany())
      for (const key of [first, rotated]) {
        expect(audit).not.toContain(key)
        expect(audit).not.toContain(hashDeviceToken(key))
      }
    })
  })

  describe('device routes', () => {
    const setUp = async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      const page = (await (await register(headers)).json()) as DeviceConnection
      return { headers, deviceId: page.smart_safe?.device_id }
    }

    test('whoami names the board that owns the key', async () => {
      const { headers, deviceId } = await setUp()
      const key = await issue(headers, 'esp32_cam')
      const component = await db.deviceComponent.findFirstOrThrow({ where: { kind: 'esp32_cam' } })

      const response = await whoami(`Bearer ${key}`)
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(await response.json()).toEqual({ id: component.id, kind: 'esp32_cam', name: 'ESP32-CAM', device_id: deviceId })
    })

    test('a missing, malformed, unknown, or revoked token gets the same 401', async () => {
      const { headers } = await setUp()
      const revoked = await issue(headers, 'esp32')
      await keyAction(headers, 'esp32', '/revoke')

      const bodies = []
      for (const authorization of [
        undefined,
        'Bearer not-a-device-token',
        `Bearer jbx_dev_${'A'.repeat(43)}`,
        `Bearer ${revoked}`,
      ]) {
        const response = await whoami(authorization)
        expect(response.status).toBe(401)
        bodies.push(await response.text())
      }
      expect(new Set(bodies).size).toBe(1)
      expect(bodies[3]).not.toContain(revoked)
    })

    test('30 failed attempts from one IP block it for 15 minutes', async () => {
      const { headers } = await setUp()
      const key = await issue(headers, 'esp32')
      for (let attempt = 0; attempt < 30; attempt += 1) {
        expect((await whoami(`Bearer jbx_dev_${'B'.repeat(43)}`)).status).toBe(401)
      }

      const limited = await whoami(`Bearer ${key}`)
      expect(limited.status).toBe(429)
      expect(limited.headers.get('retry-after')).toBe('900')
      expect((await whoami(`Bearer ${key}`, '198.51.100.2')).status).toBe(200)
    })

    test('each board may send 120 requests a minute', async () => {
      const { headers } = await setUp()
      const key = await issue(headers, 'esp32')
      for (let attempt = 0; attempt < 120; attempt += 1) expect((await whoami(`Bearer ${key}`)).status).toBe(200)

      const limited = await whoami(`Bearer ${key}`)
      expect(limited.status).toBe(429)
      expect((await errorOf(limited)).code).toBe('rate_limited')
      clock += 60 * 1000
      expect((await whoami(`Bearer ${key}`)).status).toBe(200)
    })

    test('a user session is refused on a device route', async () => {
      const { headers } = await setUp()
      const bearer = await bearerSessionFor('member@example.com', 'member')

      expect((await call('GET', '/device/whoami', headers)).status).toBe(401)
      expect((await whoami(`Bearer ${bearer}`)).status).toBe(401)
    })

    test('a device token is refused on a user route', async () => {
      const { headers } = await setUp()
      const key = await issue(headers, 'esp32')

      const response = await call('GET', '/profile', { authorization: `Bearer ${key}` })
      expect(response.status).toBe(401)
      expect((await call('GET', PAGE, { authorization: `Bearer ${key}` })).status).toBe(401)
    })
  })
})
