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
import { openPinVerifier, pinVerifierHash, SAFE_PIN_PURPOSE } from '../lib/safe-pin'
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

  const pinKey = new Uint8Array(32).fill(9)
  let pinSecrets = createSecretBox(pinKey, SAFE_PIN_PURPOSE)

  const buildApp = () =>
    createApp()
      .use(authRoutes({ db, secureCookies: true, now: () => clock }))
      .use(profileRoutes({ db, now: () => clock }))
      .use(deviceConnectionRoutes({ db, pinSecrets, now: () => clock }))
      .use(deviceRoutes({ db, notifications, evidence: new EvidenceStore(join(tmpdir(), 'jagabox-unused-evidence')), pinSecrets, trustedProxyIpHeader: 'x-forwarded-for', now: () => clock }))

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
    await db.safePin.deleteMany()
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
    pinSecrets = createSecretBox(pinKey, SAFE_PIN_PURPOSE)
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
          pin_in_sync: null,
        },
        provisioning: [],
        safe_pin: { status: 'not_set', mode: null, set_at: null, applied_at: null },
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
      expect(body.safe_pin).toEqual({ status: 'not_set', mode: null, set_at: null, applied_at: null })
      expect(body.diagnostics.pin_in_sync).toBeNull()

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
      expect('safe_pin' in body).toBe(false)
      expect(text).not.toContain('key')
      // Device Diagnostics is shown to a Member too (device-communication.md, section 4.3).
      expect(body.diagnostics).toEqual({
        last_telemetry_at: null,
        sensors_reporting: null,
        device_clock_synced: null,
        last_photo_at: null,
        last_photo_failed_at: null,
        pin_in_sync: null,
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

  describe('Safe PIN', () => {
    const PIN = '432143'
    type ConfigBody = { config_version: number; pin_mode: string; safe_pin: null | { algorithm: string; salt: string; hash: string } }

    const setPin = (
      headers: Record<string, string>,
      pin: unknown = PIN,
      { confirm = pin, currentPassword = password }: { confirm?: unknown; currentPassword?: string } = {},
    ) => call('PUT', `${PAGE}/safe-pin`, headers, { pin, confirm_pin: confirm, current_password: currentPassword })

    const deviceHeaders = (key: string) => ({ authorization: `Bearer ${key}`, 'x-forwarded-for': '198.51.100.1' })
    const config = (key: string) => call('GET', '/device/config', deviceHeaders(key))
    const beat = (key: string, applied?: number) =>
      call('POST', '/device/heartbeat', deviceHeaders(key), {
        firmware_version: '1.0.0',
        rssi_dbm: -61,
        ...(applied !== undefined && { applied_config_version: applied }),
      })
    const versionOf = async (response: Response) => ((await response.json()) as { config_version: number }).config_version
    const page = async (headers: Record<string, string>) => (await (await read(headers)).json()) as DeviceConnection
    const controller = () => db.deviceComponent.findFirstOrThrow({ where: { kind: 'esp32' } })
    const storedVerifier = async () => openPinVerifier(pinSecrets, await db.safePin.findFirstOrThrow())

    const setUp = async () => {
      const master = await signInAs('master@example.com', 'master')
      await register(master.headers)
      return master
    }

    test('the Master sets the PIN: version 1, no-store, and never echoed', async () => {
      const { headers, userId } = await setUp()
      const response = await setPin(headers)
      const text = await response.text()

      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(JSON.parse(text)).toEqual({ safe_pin: { status: 'pending', mode: 'custom', set_at: new Date(clock).toISOString(), applied_at: null } })
      expect(text).not.toContain(PIN)

      const row = await db.safePin.findFirstOrThrow()
      expect(row).toMatchObject({ configVersion: 1, algorithm: 'sha256', setByUserId: userId, verifierKeyId: pinSecrets.keyId })
      expect(JSON.stringify(row)).not.toContain(PIN)
      const verifier = await storedVerifier()
      expect(verifier?.hash).toBe(pinVerifierHash(Buffer.from(verifier?.salt ?? '', 'hex'), PIN))
    })

    test('the audit entry holds only the version, never the PIN, salt, or hash', async () => {
      const { headers, userId } = await setUp()
      await setPin(headers)
      const verifier = await storedVerifier()

      const audit = await db.accountAuditLog.findFirstOrThrow({ where: { action: 'device.safe_pin_set' } })
      expect(audit).toMatchObject({ actorUserId: userId, targetUserId: userId })
      expect(audit.metadata).toEqual({ config_version: 1 })
      const all = JSON.stringify(await db.accountAuditLog.findMany())
      for (const secret of [PIN, verifier?.salt ?? '-', verifier?.hash ?? '-']) expect(all).not.toContain(secret)
    })

    test('each save bumps the version and uses a new salt', async () => {
      const { headers } = await setUp()
      const verifiers = []
      for (const expected of [1, 2, 3]) {
        expect((await setPin(headers)).status).toBe(200)
        expect((await db.safePin.findFirstOrThrow()).configVersion).toBe(expected)
        verifiers.push(await storedVerifier())
      }
      expect(new Set(verifiers.map((verifier) => verifier?.salt)).size).toBe(3)
      expect(new Set(verifiers.map((verifier) => verifier?.hash)).size).toBe(3)
      expect(await db.safePin.count()).toBe(1)
    })

    test('parallel saves get unique, increasing versions', async () => {
      const { headers } = await setUp()
      const responses = await Promise.all(Array.from({ length: 5 }, () => setPin(headers)))

      expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 200, 200])
      const audits = await db.accountAuditLog.findMany({ where: { action: 'device.safe_pin_set' } })
      const versions = audits.map((audit) => (audit.metadata as { config_version: number }).config_version)
      expect(versions.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
      expect((await db.safePin.findFirstOrThrow()).configVersion).toBe(5)
    })

    test.each([
      ['5 digits', '43214'],
      ['7 digits', '4321432'],
      ['a 0', '432140'],
      ['a 5', '432145'],
      ['a letter', '43a143'],
      ['spaces', ' 432143'],
      ['a number', 432143],
      ['an empty string', ''],
      ['nothing', undefined],
    ])('refuses a PIN with %s and never echoes it', async (_case, pin) => {
      const { headers } = await setUp()
      const response =
        pin === undefined
          ? await call('PUT', `${PAGE}/safe-pin`, headers, { current_password: password })
          : await setPin(headers, pin)
      const text = await response.text()

      expect(response.status).toBe(422)
      const { error } = JSON.parse(text) as ErrorBody
      expect(error.code).toBe('validation_failed')
      expect(error.fields).toHaveProperty('pin')
      if (pin !== undefined && pin !== '') expect(text).not.toContain(String(pin).trim())
      expect(await db.safePin.count()).toBe(0)
    })

    test('a confirmation that does not match is refused before the password is checked', async () => {
      const { headers } = await setUp()
      // Wrong passwords too: a mismatch never reaches the password limit.
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const response = await setPin(headers, PIN, { confirm: '432144', currentPassword: 'wrong password!!' })
        const text = await response.text()
        expect(response.status).toBe(422)
        expect((JSON.parse(text) as ErrorBody).error.fields).toEqual({ confirm_pin: 'The PINs do not match.' })
        expect(text).not.toContain(PIN)
        expect(text).not.toContain('432144')
      }
      expect(await db.safePin.count()).toBe(0)
      expect((await setPin(headers)).status).toBe(200)
    })

    test('a wrong password changes nothing', async () => {
      const { headers } = await setUp()
      const response = await setPin(headers, PIN, { currentPassword: 'wrong password!!' })

      expect(response.status).toBe(422)
      expect((await errorOf(response)).fields).toEqual({ current_password: 'The current password is incorrect.' })
      expect(await db.safePin.count()).toBe(0)
      expect(await db.accountAuditLog.count({ where: { action: 'device.safe_pin_set' } })).toBe(0)
    })

    test('shares the Device Key password limit, and a success refunds one', async () => {
      const { headers } = await setUp()
      for (let attempt = 0; attempt < 4; attempt += 1) {
        expect((await setPin(headers, PIN, { currentPassword: 'wrong password!!' })).status).toBe(422)
      }
      expect((await keyAction(headers, 'esp32', '')).status).toBe(201)
      expect((await keyAction(headers, 'esp32', '/rotate', 'wrong password!!')).status).toBe(422)

      const limited = await setPin(headers)
      expect(limited.status).toBe(429)
      expect(limited.headers.get('retry-after')).toBeString()
      expect((await errorOf(limited)).code).toBe('rate_limited')
      expect(await db.safePin.count()).toBe(0)

      clock += 15 * 60 * 1000
      expect((await setPin(headers)).status).toBe(200)
      expect((await setPin(headers)).status).toBe(200)
    })

    test('only the Master, with a session and the CSRF token, can set it', async () => {
      const master = await setUp()
      const member = await signInAs('member@example.com', 'member')

      const forbidden = await setPin(member.headers)
      expect(forbidden.status).toBe(403)
      expect((await errorOf(forbidden)).code).toBe('forbidden')
      // The role is checked before the confirmation.
      expect((await setPin(member.headers, PIN, { confirm: '111111' })).status).toBe(403)

      const noCsrf = await setPin({ cookie: master.headers.cookie ?? '' })
      expect(noCsrf.status).toBe(403)
      expect((await errorOf(noCsrf)).code).toBe('csrf_failed')
      expect((await setPin({})).status).toBe(401)

      const memberBearer = await bearerSessionFor('member2@example.com', 'member')
      expect((await setPin({ authorization: `Bearer ${memberBearer}` })).status).toBe(403)
      expect(await db.safePin.count()).toBe(0)
    })

    test('needs a registered SmartSafe, checked after the password', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      expect((await errorOf(await setPin(headers, PIN, { currentPassword: 'wrong password!!' }))).fields).toHaveProperty(
        'current_password',
      )

      const response = await setPin(headers)
      expect(response.status).toBe(409)
      expect((await errorOf(response)).code).toBe('not_registered')
    })

    test('the ESP32 Controller reads its config; the camera cannot', async () => {
      const { headers } = await setUp()
      const controllerKey = await issue(headers, 'esp32')
      const cameraKey = await issue(headers, 'esp32_cam')

      const before = await config(controllerKey)
      expect(before.status).toBe(200)
      expect(before.headers.get('cache-control')).toBe('no-store')
      expect(await before.json()).toEqual({ config_version: 0, pin_mode: 'firmware_default', safe_pin: null })

      await setPin(headers)
      const after = await config(controllerKey)
      const text = await after.text()
      const body = JSON.parse(text) as ConfigBody
      expect(after.status).toBe(200)
      expect(body).toEqual({ config_version: 1, pin_mode: 'custom', safe_pin: { algorithm: 'sha256', ...(await storedVerifier()) } as ConfigBody['safe_pin'] })
      expect(body.safe_pin?.salt).toMatch(/^[0-9a-f]{32}$/)
      expect(body.safe_pin?.hash).toBe(pinVerifierHash(Buffer.from(body.safe_pin?.salt ?? '', 'hex'), PIN))
      expect(text).not.toContain(PIN)

      const camera = await config(cameraKey)
      expect(camera.status).toBe(403)
      expect((await errorOf(camera)).code).toBe('forbidden')
      expect((await call('GET', '/device/config', { 'x-forwarded-for': '198.51.100.1' })).status).toBe(401)
      expect((await call('GET', '/device/config', headers)).status).toBe(401)
    })

    describe('reset to the firmware PIN (JB-013)', () => {
      const reset = (headers: Record<string, string>, currentPassword = password) =>
        call('POST', `${PAGE}/safe-pin/reset`, headers, { current_password: currentPassword })

      test('drops the verifier, bumps the version, audits it, and tells the board firmware_default', async () => {
        const { headers, userId } = await setUp()
        const key = await issue(headers, 'esp32')
        await setPin(headers)
        expect((await beat(key, 1)).status).toBe(200)

        clock += 1000
        const response = await reset(headers)
        const text = await response.text()
        expect(response.status).toBe(200)
        expect(response.headers.get('cache-control')).toBe('no-store')
        expect(JSON.parse(text)).toEqual({
          safe_pin: { status: 'pending', mode: 'firmware_default', set_at: new Date(clock).toISOString(), applied_at: null },
        })

        const row = await db.safePin.findFirstOrThrow()
        expect(row).toMatchObject({ configVersion: 2, mode: 'firmware_default', verifierCiphertext: null, verifierKeyId: null })
        const audit = await db.accountAuditLog.findFirstOrThrow({ where: { action: 'device.safe_pin_reset' } })
        expect(audit).toMatchObject({ actorUserId: userId, targetUserId: userId, metadata: { config_version: 2 } })

        expect(await versionOf(await beat(key, 1))).toBe(2)
        const config = await (await call('GET', '/device/config', deviceHeaders(key))).json()
        expect(config).toEqual({ config_version: 2, pin_mode: 'firmware_default', safe_pin: null })

        // The board applies version 2: the page shows the firmware PIN as applied.
        await beat(key, 2)
        expect((await page(headers)).safe_pin).toMatchObject({ status: 'applied', mode: 'firmware_default' })

        // A new PIN afterwards is custom again, with the next version.
        await setPin(headers)
        expect(await db.safePin.findFirstOrThrow()).toMatchObject({ configVersion: 3, mode: 'custom' })
        expect(((await (await call('GET', '/device/config', deviceHeaders(key))).json()) as ConfigBody).pin_mode).toBe('custom')
      })

      test('needs a PIN set from the web, the Master role, CSRF, and the password', async () => {
        const { headers } = await setUp()
        const notSet = await reset(headers)
        expect(notSet.status).toBe(409)
        expect((await errorOf(notSet)).code).toBe('safe_pin_not_set')

        await setPin(headers)
        const wrong = await reset(headers, 'not the password')
        expect(wrong.status).toBe(422)
        expect((await errorOf(wrong)).fields).toEqual({ current_password: 'The current password is incorrect.' })
        expect(await db.safePin.findFirstOrThrow()).toMatchObject({ configVersion: 1, mode: 'custom' })

        const member = await signInAs('member@example.com', 'member')
        expect((await reset(member.headers)).status).toBe(403)
        const noCsrf = await call('POST', `${PAGE}/safe-pin/reset`, { cookie: headers.cookie ?? '' }, { current_password: password })
        expect(noCsrf.status).toBe(403)

        expect((await reset(headers)).status).toBe(200)
        const again = await reset(headers)
        expect(again.status).toBe(409)
        expect(await db.accountAuditLog.count({ where: { action: 'device.safe_pin_reset' } })).toBe(1)
      })
    })

    test('a verifier sealed with another key answers 503 until the PIN is saved again', async () => {
      const { headers } = await setUp()
      const key = await issue(headers, 'esp32')
      await setPin(headers)

      pinSecrets = createSecretBox(new Uint8Array(32).fill(10), SAFE_PIN_PURPOSE)
      app = buildApp()
      const response = await config(key)
      expect(response.status).toBe(503)
      expect(await errorOf(response)).toEqual({ code: 'config_unavailable', message: 'The configuration is not available.' })
      // The status page and the heartbeat need no decryption.
      expect((await page(headers)).safe_pin?.status).toBe('pending')
      expect(await versionOf(await beat(key))).toBe(1)

      expect((await setPin(headers)).status).toBe(200)
      expect(await versionOf(await config(key))).toBe(2)
    })

    test('the heartbeat answers the current version to the ESP32 Controller and 0 to the camera', async () => {
      const { headers } = await setUp()
      const controllerKey = await issue(headers, 'esp32')
      const cameraKey = await issue(headers, 'esp32_cam')

      expect(await versionOf(await beat(controllerKey))).toBe(0)
      await setPin(headers)
      await setPin(headers)
      expect(await versionOf(await beat(controllerKey, 0))).toBe(2)
      expect(await versionOf(await beat(cameraKey, 2))).toBe(0)

      // The camera's report is ignored.
      const camera = await db.deviceComponent.findFirstOrThrow({ where: { kind: 'esp32_cam' } })
      expect(camera).toMatchObject({ appliedConfigVersion: null, configAppliedAt: null })
    })

    test('stores the applied version and changes its time only when the value changes', async () => {
      const { headers } = await setUp()
      const key = await issue(headers, 'esp32')

      await beat(key)
      expect(await controller()).toMatchObject({ appliedConfigVersion: null, configAppliedAt: null })

      const first = clock
      await beat(key, 0)
      expect(await controller()).toMatchObject({ appliedConfigVersion: 0, configAppliedAt: new Date(first) })

      clock += 30 * 1000
      await beat(key, 0)
      await beat(key)
      expect(await controller()).toMatchObject({ appliedConfigVersion: 0, configAppliedAt: new Date(first) })

      clock += 30 * 1000
      await beat(key, 1)
      expect(await controller()).toMatchObject({ appliedConfigVersion: 1, configAppliedAt: new Date(clock) })
    })

    test('a board coming back from Offline stores its version too', async () => {
      const { headers } = await setUp()
      const key = await issue(headers, 'esp32')
      await setPin(headers)
      await db.deviceComponent.updateMany({
        where: { kind: 'esp32' },
        data: { connectivity: 'offline', lastSeenAt: new Date(clock - 120 * 1000) },
      })

      expect(await versionOf(await beat(key, 1))).toBe(1)
      expect(await controller()).toMatchObject({ connectivity: 'online', appliedConfigVersion: 1, configAppliedAt: new Date(clock) })
      expect(await db.deviceEvent.count({ where: { code: 'device.online' } })).toBe(1)
    })

    test('the status goes not set, waiting, applied, and back to waiting after a reflash', async () => {
      const { headers } = await setUp()
      const key = await issue(headers, 'esp32')
      const member = await signInAs('member@example.com', 'member')

      expect((await page(headers)).safe_pin).toEqual({ status: 'not_set', mode: null, set_at: null, applied_at: null })
      expect((await page(headers)).diagnostics.pin_in_sync).toBeNull()
      await beat(key, 0)
      expect((await page(headers)).safe_pin?.status).toBe('not_set')

      const setAt = new Date(clock).toISOString()
      await setPin(headers)
      expect((await page(headers)).safe_pin).toEqual({ status: 'pending', mode: 'custom', set_at: setAt, applied_at: null })
      expect((await page(headers)).diagnostics.pin_in_sync).toBe(false)

      clock += 30 * 1000
      await beat(key, 1)
      const appliedAt = new Date(clock).toISOString()
      const applied = await page(headers)
      expect(applied.safe_pin).toEqual({ status: 'applied', mode: 'custom', set_at: setAt, applied_at: appliedAt })
      expect(applied.diagnostics.pin_in_sync).toBe(true)

      // A Member sees the sync fact but not the Safe PIN section.
      const forMember = await page(member.headers)
      expect(forMember.diagnostics.pin_in_sync).toBe(true)
      expect('safe_pin' in forMember).toBe(false)

      // A reflashed board reports 0 until it fetches the config again.
      clock += 30 * 1000
      await beat(key, 0)
      expect((await page(headers)).safe_pin).toEqual({ status: 'pending', mode: 'custom', set_at: setAt, applied_at: null })
      expect((await page(member.headers)).diagnostics.pin_in_sync).toBe(false)

      clock += 30 * 1000
      await beat(key, 1)
      expect((await page(headers)).safe_pin).toEqual({ status: 'applied', mode: 'custom', set_at: setAt, applied_at: new Date(clock).toISOString() })

      // A new PIN waits for the safe again.
      await setPin(headers)
      expect((await page(headers)).safe_pin?.status).toBe('pending')
      expect(JSON.stringify(await page(headers))).not.toContain(PIN)
    })

    test('Revoke of the ESP32 Controller key clears the applied version; Rotate keeps it', async () => {
      const { headers } = await setUp()
      const key = await issue(headers, 'esp32')
      await setPin(headers)
      await beat(key, 1)

      const rotated = ((await (await keyAction(headers, 'esp32', '/rotate')).json()) as IssuedKey).key.device_key
      expect(await controller()).toMatchObject({ appliedConfigVersion: 1 })
      expect((await page(headers)).safe_pin?.status).toBe('applied')

      expect((await keyAction(headers, 'esp32', '/revoke')).status).toBe(204)
      expect(await controller()).toMatchObject({ appliedConfigVersion: null, configAppliedAt: null })
      expect((await page(headers)).safe_pin?.status).toBe('pending')
      // The revoked key can no longer report anything.
      expect((await beat(rotated, 1)).status).toBe(401)
      expect(await controller()).toMatchObject({ appliedConfigVersion: null })
    })
  })

  describe('deregister (JB-014)', () => {
    const PIN = '432143'
    const deregister = (headers: Record<string, string>, deviceId = 'JB-SAFE-0001', currentPassword = password) =>
      call('POST', `${PAGE}/smart-safe/deregister`, headers, { device_id: deviceId, current_password: currentPassword })
    const deviceHeaders = (key: string) => ({ authorization: `Bearer ${key}`, 'x-forwarded-for': '198.51.100.1' })
    const beat = (key: string, applied?: number) =>
      call('POST', '/device/heartbeat', deviceHeaders(key), {
        firmware_version: '1.0.0',
        rssi_dbm: -61,
        ...(applied !== undefined && { applied_config_version: applied }),
      })
    const setPin = (headers: Record<string, string>) =>
      call('PUT', `${PAGE}/safe-pin`, headers, { pin: PIN, confirm_pin: PIN, current_password: password })

    test('revokes every key, keeps the history, and shows the unregistered page', async () => {
      const { headers, userId } = await signInAs('master@example.com', 'master')
      await register(headers)
      const controllerKey = await issue(headers, 'esp32')
      const cameraKey = await issue(headers, 'esp32_cam')
      await setPin(headers)
      expect((await beat(controllerKey, 1)).status).toBe(200)
      const controller = await db.deviceComponent.findFirstOrThrow({ where: { kind: 'esp32' } })
      await db.telemetryReading.create({
        data: { componentId: controller.id, temperatureC: 25, humidityPct: 50, doorState: 'closed', lockState: 'locked' },
      })

      clock += 1000
      const response = await deregister(headers, ' jb-safe-0001 ')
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
          pin_in_sync: null,
        },
        provisioning: [],
        safe_pin: { status: 'not_set', mode: null, set_at: null, applied_at: null },
      })

      // No old Device Key is accepted.
      expect((await whoami(`Bearer ${controllerKey}`)).status).toBe(401)
      expect((await whoami(`Bearer ${cameraKey}`)).status).toBe(401)
      expect(await db.deviceKey.count({ where: { revokedAt: null } })).toBe(0)

      // The old SmartSafe, its boards, PIN, and telemetry stay as history.
      expect(await db.smartSafe.findFirstOrThrow()).toMatchObject({ number: 1, deregisteredAt: new Date(clock) })
      expect(await db.deviceComponent.count({ where: { connectivity: 'not_connected' } })).toBe(2)
      expect(await db.safePin.count()).toBe(1)
      expect(await db.telemetryReading.count()).toBe(1)

      const audit = await db.accountAuditLog.findFirstOrThrow({ where: { action: 'device.smartsafe_deregistered' } })
      expect(audit).toMatchObject({ actorUserId: userId, targetUserId: userId, metadata: { device_id: 'JB-SAFE-0001' } })

      // Every Master action needs a registered SmartSafe again.
      const again = await deregister(headers)
      expect(again.status).toBe(409)
      expect((await errorOf(again)).code).toBe('not_registered')
      expect((await keyAction(headers, 'esp32', '')).status).toBe(409)
      expect((await setPin(headers)).status).toBe(409)
    })

    test('registering again gives the next number, new boards, and no PIN', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      await issue(headers, 'esp32')
      await setPin(headers)
      expect((await deregister(headers)).status).toBe(200)

      const response = await register(headers)
      const body = (await response.json()) as DeviceConnection
      expect(response.status).toBe(201)
      expect(body.smart_safe?.device_id).toBe('JB-SAFE-0002')
      expect(body.provisioning?.every((item) => !item.key_configured)).toBe(true)
      expect(body.safe_pin).toEqual({ status: 'not_set', mode: null, set_at: null, applied_at: null })
      expect(await db.smartSafe.count()).toBe(2)
      expect(await db.deviceComponent.count()).toBe(4)

      // A board flashed with a key of the new SmartSafe goes back to the firmware PIN.
      const key = await issue(headers, 'esp32')
      expect((await (await beat(key, 1)).json()) as unknown).toEqual({ config_version: 0 })
      const config = await (await call('GET', '/device/config', deviceHeaders(key))).json()
      expect(config).toEqual({ config_version: 0, pin_mode: 'firmware_default', safe_pin: null })

      // Deregistering again and registering once more never reuses a number.
      expect((await deregister(headers, 'JB-SAFE-0002')).status).toBe(200)
      const third = (await (await register(headers)).json()) as DeviceConnection
      expect(third.smart_safe?.device_id).toBe('JB-SAFE-0003')
    })

    test('the old telemetry is not shown as the new SmartSafe diagnostics', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const old = await db.deviceComponent.findFirstOrThrow({ where: { kind: 'esp32' } })
      await db.telemetryReading.create({
        data: { componentId: old.id, temperatureC: 25, humidityPct: 50, doorState: 'closed', lockState: 'locked' },
      })
      await deregister(headers)
      const body = (await (await register(headers)).json()) as DeviceConnection
      expect(body.diagnostics.last_telemetry_at).toBeNull()
      expect(((await (await read(headers)).json()) as DeviceConnection).diagnostics.last_telemetry_at).toBeNull()
    })

    test('needs the matching Device ID, the password, the Master role, and CSRF', async () => {
      const master = await signInAs('master@example.com', 'master')
      await register(master.headers)

      const mismatch = await deregister(master.headers, 'JB-SAFE-0002')
      expect(mismatch.status).toBe(422)
      expect((await errorOf(mismatch)).fields).toEqual({ device_id: 'The Device ID does not match.' })

      const wrong = await deregister(master.headers, 'JB-SAFE-0001', 'not the password')
      expect(wrong.status).toBe(422)
      expect((await errorOf(wrong)).fields).toEqual({ current_password: 'The current password is incorrect.' })

      const member = await signInAs('member@example.com', 'member')
      expect((await deregister(member.headers)).status).toBe(403)
      expect((await deregister({ cookie: master.headers.cookie ?? '' })).status).toBe(403)
      expect(await db.smartSafe.count({ where: { deregisteredAt: null } })).toBe(1)
      expect(await db.accountAuditLog.count({ where: { action: 'device.smartsafe_deregistered' } })).toBe(0)
    })

    test('two parallel deregisters write one audit entry', async () => {
      const { headers } = await signInAs('master@example.com', 'master')
      await register(headers)
      const statuses = (await Promise.all([deregister(headers), deregister(headers)])).map((response) => response.status)
      expect(statuses.sort()).toEqual([200, 409])
      expect(await db.accountAuditLog.count({ where: { action: 'device.smartsafe_deregistered' } })).toBe(1)
    })
  })
})
