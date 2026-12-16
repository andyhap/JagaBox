// Runs against a real PostgreSQL database. See the note at the top of auth.test.ts.
// Covers the dashboard read routes: overview, telemetry, events, evidence,
// the photo file, and the Master-only delete. Photos go to a temporary directory.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import type { ErrorBody } from '../lib/errors'
import { EvidenceStore } from '../lib/evidence-store'
import { hashPassword } from '../lib/password'
import { SAFE_PIN_PURPOSE } from '../lib/safe-pin'
import { createSecretBox } from '../lib/secret-box'
import { SESSION_COOKIE } from '../lib/session-guard'
import { makeJpeg } from '../lib/test-jpeg'
import type { EventView, EvidenceView, TelemetryView } from '../services/dashboard'
import { createDeviceKey, deregisterSmartSafe, registerSmartSafe } from '../services/device-registry'
import { NotificationService } from '../services/notifications'
import { authRoutes } from './auth'
import { deviceRoutes } from './device'
import { smartSafeRoutes } from './smartsafe'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

type Session = { headers: Record<string, string>; userId: string }
type EventPage = { since: string; events: EventView[]; next_cursor: string | null; page: number | null; total: number }
type EvidencePage = {
  since: string
  summary: { photos: number; linked: number; upload_failures_24h: number }
  evidence: EvidenceView[]
  next_cursor: string | null
}

describe.skipIf(!usableDatabase)('smartsafe read routes', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const password = 'correct horse battery'
  const passwordHash = hashPassword(password)
  const pinSecrets = createSecretBox(new Uint8Array(32).fill(3), SAFE_PIN_PURPOSE)

  // A fixed clock on a 5-minute boundary keeps the trend buckets predictable.
  let clock = 0
  let evidenceDir = ''
  let store: EvidenceStore
  let app: ReturnType<typeof buildApp>
  let controllerKey = ''
  let cameraKey = ''

  function buildApp() {
    const notifications = new NotificationService({
      db,
      secrets: createSecretBox(new Uint8Array(32).fill(5), 'telegram-bot-token'),
      telegram: {
        getMe: async () => ({ ok: true, value: { username: null } }),
        sendMessage: async () => ({ ok: true, value: { messageId: 1 } }),
        sendPhoto: async () => ({ ok: true, value: { messageId: 1 } }),
      },
      evidence: store,
      now: () => clock,
    })
    return createApp()
      .use(authRoutes({ db, secureCookies: true, now: () => clock }))
      .use(deviceRoutes({ db, notifications, evidence: store, pinSecrets, trustedProxyIpHeader: 'x-forwarded-for', now: () => clock }))
      .use(smartSafeRoutes({ db, evidence: store, now: () => clock }))
  }

  const call = (method: string, path: string, headers: Record<string, string> = {}, body?: string | Uint8Array) =>
    app.handle(new Request(`http://localhost/api/v1${path}`, { method, headers, ...(body !== undefined && { body }) }))
  const get = (path: string, session: Session) => call('GET', `/smartsafe${path}`, session.headers)
  const json = async <T>(response: Response) => (await response.json()) as T
  const errorOf = async (response: Response) => ((await response.json()) as ErrorBody).error

  const signInAs = async (email: string, role: 'master' | 'member'): Promise<Session> => {
    await db.user.create({ data: { name: 'Test User', email, passwordHash: await passwordHash, role } })
    const response = await call(
      'POST',
      '/auth/login',
      { 'content-type': 'application/json' },
      JSON.stringify({ email, password }),
    )
    const body = await json<{ csrf_token: string; user: { id: string } }>(response)
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith(`${SESSION_COOKIE}=`)) ?? ''
    return { headers: { cookie: cookie.split(';')[0] ?? '', 'x-csrf-token': body.csrf_token }, userId: body.user.id }
  }

  const bearerFor = async (email: string): Promise<Session> => {
    await db.user.create({ data: { name: 'Phone User', email, passwordHash: await passwordHash, role: 'member' } })
    const response = await call(
      'POST',
      '/auth/login',
      { 'content-type': 'application/json' },
      JSON.stringify({ email, password, client_type: 'android' }),
    )
    const { token } = await json<{ token: string }>(response)
    return { headers: { authorization: `Bearer ${token}` }, userId: '' }
  }

  const device = (path: string, key: string, body: string | Uint8Array, headers: Record<string, string>) =>
    call('POST', `/device${path}`, { authorization: `Bearer ${key}`, 'x-forwarded-for': '198.51.100.1', ...headers }, body)

  const telemetry = (temperature: number | null, humidity: number | null, door = 'closed', lock = 'locked') =>
    device(
      '/telemetry',
      controllerKey,
      JSON.stringify({ temperature_c: temperature, humidity_pct: humidity, door, lock }),
      { 'content-type': 'application/json' },
    )

  let eventCounter = 0
  const deviceEvent = (code: string, payload?: unknown) =>
    device('/events', controllerKey, JSON.stringify({ event_id: `boot1:${(eventCounter += 1)}`, code, payload }), {
      'content-type': 'application/json',
    })

  const photoBytes = makeJpeg({ width: 800, height: 600, byteLength: 9_000 })
  let captureCounter = 0
  const upload = (reason = 'PINTU') =>
    device('/evidence', cameraKey, photoBytes, {
      'content-type': 'image/jpeg',
      'x-alarm-reason': reason,
      'x-capture-id': `cam1:${(captureCounter += 1)}`,
      'x-photo-sequence': '1',
    })

  const serverEvent = (code: string, severity: 'info' | 'warning' | 'critical', receivedAt: Date) =>
    db.deviceEvent.create({
      data: {
        code,
        severity,
        receivedAt,
        component: { connect: { smartSafeId_kind: { smartSafeId: safeId, kind: 'esp32' } } },
      },
    })

  let safeId = ''

  const clearTables = async () => {
    await db.notificationDelivery.deleteMany()
    await db.evidencePhoto.deleteMany()
    await db.telemetryReading.deleteMany()
    await db.deviceEvent.deleteMany()
    await db.deviceKey.deleteMany()
    await db.deviceComponent.deleteMany()
    await db.safePin.deleteMany()
    await db.smartSafe.deleteMany()
    await db.$executeRaw`SELECT setval('smart_safes_number_seq', 1, false)`
    await db.accountAuditLog.deleteMany()
    await db.session.deleteMany()
    await db.user.updateMany({ data: { createdByUserId: null } })
    await db.user.deleteMany()
  }

  const setUpSafe = async (masterId: string) => {
    await registerSmartSafe(db, masterId, new Date(clock))
    safeId = (await db.smartSafe.findFirstOrThrow()).id
    controllerKey = (await createDeviceKey(db, masterId, 'esp32', new Date(clock))).key.device_key
    cameraKey = (await createDeviceKey(db, masterId, 'esp32_cam', new Date(clock))).key.device_key
  }

  beforeEach(async () => {
    await clearTables()
    if (evidenceDir) await rm(evidenceDir, { recursive: true, force: true })
    evidenceDir = await mkdtemp(join(tmpdir(), 'jagabox-dashboard-test-'))
    store = await EvidenceStore.open(evidenceDir, { minFreeBytes: 1 })
    clock = Math.floor(Date.now() / (5 * MINUTE)) * 5 * MINUTE
    eventCounter = 0
    captureCounter = 0
    app = buildApp()
  })

  afterAll(async () => {
    await clearTables()
    if (evidenceDir) await rm(evidenceDir, { recursive: true, force: true })
    await db.$disconnect()
  })

  describe('access', () => {
    test('every route needs a session', async () => {
      for (const path of ['/overview', '/telemetry/latest', '/telemetry/trend', '/events', '/evidence']) {
        const response = await call('GET', `/smartsafe${path}`)
        expect(response.status).toBe(401)
      }
    })

    test('a Member reads with no-store; a bad query is a validation error', async () => {
      const member = await signInAs('member@example.com', 'member')
      const response = await get('/events', member)
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect((await get('/events?range=1y', member)).status).toBe(422)
      expect((await get('/events?ref=xyz', member)).status).toBe(422)
      expect((await get('/events?code=door.unknown', member)).status).toBe(422)
      expect((await get('/events?cursor=bad', member)).status).toBe(422)
      expect((await get('/events?page=0', member)).status).toBe(422)
      expect((await get('/evidence/not-a-uuid', member)).status).toBe(422)
    })
  })

  describe('overview and telemetry', () => {
    test('is empty before the SmartSafe is registered', async () => {
      const master = await signInAs('master@example.com', 'master')
      expect(await json(await get('/overview', master))).toEqual({
        smart_safe: null,
        components: [],
        telemetry: null,
        recent_events: [],
        last_24h: { events: { info: 0, warning: 0, critical: 0 }, photos: 0, upload_failures: 0 },
        latest_evidence: null,
      })
      expect(await json(await get('/telemetry/latest', master))).toEqual({ telemetry: null, stale_after_s: 180 })
    })

    test('shows the latest reading, recent events, counts, and the latest photo', async () => {
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      expect((await telemetry(26.5, 55, 'open', 'unlocked')).status).toBe(204)
      expect((await deviceEvent('access.granted', { method: 'rfid' })).status).toBe(204)
      expect((await deviceEvent('alarm.door_forced')).status).toBe(204)
      expect((await upload()).status).toBe(204)

      const overview = await json<{
        smart_safe: { device_id: string }
        components: { kind: string }[]
        telemetry: TelemetryView
        recent_events: EventView[]
        last_24h: { events: Record<string, number>; photos: number; upload_failures: number }
        latest_evidence: EvidenceView
      }>(await get('/overview', master))

      expect(overview.smart_safe.device_id).toBe('JB-SAFE-0001')
      expect(overview.components.map(({ kind }) => kind)).toEqual(['esp32', 'esp32_cam'])
      expect(overview.telemetry).toEqual({
        received_at: new Date(clock).toISOString(),
        occurred_at: null,
        temperature_c: 26.5,
        humidity_pct: 55,
        door: 'open',
        lock: 'unlocked',
        stale: false,
      })
      expect(overview.recent_events.map(({ code }) => code).sort()).toEqual(['access.granted', 'alarm.door_forced'])
      expect(overview.last_24h).toEqual({ events: { info: 1, warning: 0, critical: 1 }, photos: 1, upload_failures: 0 })
      expect(overview.latest_evidence.reason).toBe('door_forced')
      expect(overview.latest_evidence.event?.code).toBe('alarm.door_forced')
      expect(overview.latest_evidence.smart_safe).toEqual({ device_id: 'JB-SAFE-0001', deregistered: false })
      expect(overview.recent_events[0]?.smart_safe).toEqual({ device_id: 'JB-SAFE-0001', deregistered: false })
      expect(JSON.stringify(overview)).not.toContain('storage')
    })

    test('after a deregister, history stays but the live reading is gone', async () => {
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      await telemetry(25, 50)
      await deviceEvent('alarm.door_forced')
      await upload()
      await deregisterSmartSafe(db, master.userId, 'JB-SAFE-0001', new Date(clock))

      const overview = await json<{
        smart_safe: unknown
        telemetry: unknown
        recent_events: EventView[]
        latest_evidence: EvidenceView | null
      }>(await get('/overview', master))
      expect(overview.smart_safe).toBeNull()
      expect(overview.telemetry).toBeNull()
      expect(overview.recent_events.map(({ code }) => code)).toEqual(['alarm.door_forced'])
      expect(overview.latest_evidence?.reason).toBe('door_forced')
      // Rows from the deregistered SmartSafe say so, for the Device ID label.
      const old = { device_id: 'JB-SAFE-0001', deregistered: true }
      expect(overview.recent_events[0]?.smart_safe).toEqual(old)
      expect(overview.latest_evidence?.smart_safe).toEqual(old)
      expect((await json<{ events: EventView[] }>(await get('/events', master))).events[0]?.smart_safe).toEqual(old)
      expect((await json<{ evidence: EvidenceView[] }>(await get('/evidence', master))).evidence[0]?.smart_safe).toEqual(old)
      expect(await json(await get('/telemetry/latest', master))).toEqual({ telemetry: null, stale_after_s: 180 })
      expect((await json<{ points: unknown[] }>(await get('/telemetry/trend', master))).points).toHaveLength(1)
    })

    test('marks the reading stale after 3 minutes', async () => {
      const member = await signInAs('member@example.com', 'member')
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      await telemetry(25, 50)

      clock += 3 * MINUTE
      expect((await json<{ telemetry: TelemetryView }>(await get('/telemetry/latest', member))).telemetry.stale).toBe(false)
      clock += SECOND
      expect((await json<{ telemetry: TelemetryView }>(await get('/telemetry/latest', member))).telemetry.stale).toBe(true)
    })

    test('the trend averages 5-minute buckets of the last 24 hours', async () => {
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      const component = await db.deviceComponent.findFirstOrThrow({ where: { kind: 'esp32' } })
      const reading = (offset: number, temperatureC: number | null, humidityPct: number | null) => ({
        componentId: component.id,
        receivedAt: new Date(clock - offset),
        temperatureC,
        humidityPct,
        doorState: 'closed' as const,
        lockState: 'locked' as const,
      })
      await db.telemetryReading.createMany({
        data: [
          reading(25 * HOUR, 99, 99), // older than the window
          reading(10 * MINUTE, 24, 50),
          reading(9 * MINUTE, 26, 60),
          reading(8 * MINUTE, null, null),
          reading(4 * MINUTE, 30, 70),
        ],
      })

      const trend = await json<{
        bucket_s: number
        points: { at: string; samples: number; temperature_c: Record<string, number | null> }[]
      }>(await get('/telemetry/trend', master))

      expect(trend.bucket_s).toBe(300)
      expect(trend.points).toHaveLength(2)
      expect(trend.points[0]).toMatchObject({
        at: new Date(clock - 10 * MINUTE).toISOString(),
        samples: 3,
        temperature_c: { avg: 25, min: 24, max: 26 },
      })
      expect(trend.points[1]).toMatchObject({
        at: new Date(clock - 5 * MINUTE).toISOString(),
        samples: 1,
        temperature_c: { avg: 30, min: 30, max: 30 },
      })
    })
  })

  describe('events', () => {
    test('filters by range, severity, code, source, and reference, newest first', async () => {
      const member = await signInAs('member@example.com', 'member')
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      await deviceEvent('access.denied', { method: 'pin' })
      clock += SECOND
      await deviceEvent('door.opened')
      const offline = await serverEvent('device.offline', 'warning', new Date(clock - 2 * DAY))
      await serverEvent('device.online', 'warning', new Date(clock - 40 * DAY))

      const all = await json<EventPage>(await get('/events', member))
      expect(all.since).toBe(new Date(clock - 30 * DAY).toISOString())
      expect(all.events.map(({ code }) => code)).toEqual(['door.opened', 'access.denied', 'device.offline'])
      expect(all.events[1]).toMatchObject({ severity: 'warning', source: 'esp32', payload: { method: 'pin' }, evidence: [] })
      expect(all.events[2]).toMatchObject({ id: offline.id, ref: offline.id.slice(0, 8), source: 'server' })

      const codes = async (query: string) =>
        (await json<EventPage>(await get(`/events?${query}`, member))).events.map(({ code }) => code)
      expect(await codes('range=24h')).toEqual(['door.opened', 'access.denied'])
      expect(await codes('range=90d')).toHaveLength(4)
      expect(await codes('severity=info')).toEqual(['door.opened'])
      expect(await codes('code=access.denied')).toEqual(['access.denied'])
      expect(await codes('source=server')).toEqual(['device.offline'])
      expect(await codes('source=esp32_cam')).toEqual([])
      expect(await codes(`ref=${offline.id.slice(0, 8).toUpperCase()}`)).toEqual(['device.offline'])
    })

    test('pages with a cursor', async () => {
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      for (let index = 0; index < 5; index += 1) {
        await deviceEvent('door.opened')
        clock += SECOND
      }
      const first = await json<EventPage>(await get('/events?limit=3', master))
      expect(first.events).toHaveLength(3)
      expect(first.next_cursor).not.toBeNull()
      const second = await json<EventPage>(await get(`/events?limit=3&cursor=${first.next_cursor}`, master))
      expect(second.events).toHaveLength(2)
      expect(second.next_cursor).toBeNull()
      const ids = [...first.events, ...second.events].map(({ id }) => id)
      expect(new Set(ids).size).toBe(5)
    })

    test('pages by number with the filtered total', async () => {
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      for (let index = 0; index < 5; index += 1) {
        await deviceEvent('door.opened')
        clock += SECOND
      }
      await deviceEvent('access.denied')
      const page = (query: string) => get(`/events?code=door.opened&limit=2&${query}`, master).then(json<EventPage>)
      const [first, second, third, past] = await Promise.all([page('page=1'), page('page=2'), page('page=3'), page('page=4')])
      expect([first, second, third].map(({ events }) => events.length)).toEqual([2, 2, 1])
      expect(second).toMatchObject({ page: 2, total: 5 })
      expect(third.next_cursor).toBeNull()
      expect(past).toMatchObject({ events: [], total: 5 })
      const ids = [first, second, third].flatMap(({ events }) => events.map(({ id }) => id))
      expect(new Set(ids).size).toBe(5)
    })

    test('lists the photos linked to an alarm', async () => {
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      await deviceEvent('alarm.shock', { peak_g: 3.5 })
      await upload('GUNCANG')
      const [event] = (await json<EventPage>(await get('/events', master))).events
      const photo = await db.evidencePhoto.findFirstOrThrow()
      expect(event?.evidence).toEqual([{ id: photo.id, ref: photo.id.slice(0, 8) }])
    })
  })

  describe('evidence', () => {
    test('lists photos with the summary, filters, and no storage key', async () => {
      const member = await signInAs('member@example.com', 'member')
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      await deviceEvent('alarm.door_forced')
      await upload('PINTU')
      clock += SECOND
      await upload('AKSES') // no alarm to link to
      await serverEvent('camera.upload_failed', 'warning', new Date(clock - HOUR))
      await serverEvent('camera.upload_failed', 'warning', new Date(clock - 2 * DAY))

      const page = await json<EvidencePage>(await get('/evidence', member))
      expect(page.summary).toEqual({ photos: 2, linked: 1, upload_failures_24h: 1 })
      expect(page.evidence.map(({ reason }) => reason)).toEqual(['access_failed', 'door_forced'])
      const [unlinked, linked] = page.evidence
      expect(unlinked?.event).toBeNull()
      expect(linked?.event?.code).toBe('alarm.door_forced')
      expect(linked).toMatchObject({ width: 800, height: 600, byte_size: photoBytes.byteLength, captured_at: null })
      expect(linked?.file_url).toBe(`/api/v1/smartsafe/evidence/${linked?.id}/file`)
      expect(JSON.stringify(page)).not.toContain('storage')

      const reasons = async (query: string) =>
        (await json<EvidencePage>(await get(`/evidence?${query}`, member))).evidence.map(({ reason }) => reason)
      expect(await reasons('reason=door_forced')).toEqual(['door_forced'])
      expect(await reasons(`ref=${linked?.ref}`)).toEqual(['door_forced'])

      const one = await json<EvidenceView>(await get(`/evidence/${linked?.id}`, member))
      expect(one).toEqual(linked as EvidenceView)
    })

    test('serves the file to a signed-in viewer with an ETag', async () => {
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      await upload()
      const photo = await db.evidencePhoto.findFirstOrThrow()
      const phone = await bearerFor('phone@example.com')

      expect((await call('GET', `/smartsafe/evidence/${photo.id}/file`)).status).toBe(401)
      const response = await get(`/evidence/${photo.id}/file`, phone)
      expect(response.status).toBe(200)
      expect(response.headers.get('content-type')).toBe('image/jpeg')
      expect(response.headers.get('cache-control')).toBe('private, no-cache')
      expect(response.headers.get('x-content-type-options')).toBe('nosniff')
      const etag = response.headers.get('etag') ?? ''
      expect(etag).toBe(`"${photo.sha256}"`)
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(photoBytes)

      const again = await call('GET', `/smartsafe/evidence/${photo.id}/file`, { ...phone.headers, 'if-none-match': etag })
      expect(again.status).toBe(304)
    })

    test('only the Master deletes, with CSRF, and the delete is audited', async () => {
      const member = await signInAs('member@example.com', 'member')
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      await upload()
      const photo = await db.evidencePhoto.findFirstOrThrow()
      const path = `/smartsafe/evidence/${photo.id}`

      const byMember = await call('DELETE', path, member.headers)
      expect(byMember.status).toBe(403)
      expect((await errorOf(byMember)).code).toBe('forbidden')

      const withoutCsrf = await call('DELETE', path, { cookie: master.headers.cookie ?? '' })
      expect(withoutCsrf.status).toBe(403)
      expect((await errorOf(withoutCsrf)).code).toBe('csrf_failed')

      expect((await call('DELETE', path, master.headers)).status).toBe(204)
      expect(await db.evidencePhoto.count()).toBe(0)
      expect(await store.read(photo.storageKey)).toBeUndefined()
      const audit = await db.accountAuditLog.findFirstOrThrow({ where: { action: 'evidence.deleted' } })
      expect(audit).toMatchObject({
        actorUserId: master.userId,
        targetUserId: master.userId,
        metadata: { evidence_id: photo.id, reason: 'door_forced' },
      })

      expect((await get(`/evidence/${photo.id}`, master)).status).toBe(404)
      expect((await get(`/evidence/${photo.id}/file`, master)).status).toBe(404)
      expect((await call('DELETE', path, master.headers)).status).toBe(404)
    })

    test('a photo whose file is gone answers 404 and can still be deleted', async () => {
      const master = await signInAs('master@example.com', 'master')
      await setUpSafe(master.userId)
      await upload()
      const photo = await db.evidencePhoto.findFirstOrThrow()
      await store.remove(photo.storageKey)

      expect((await get(`/evidence/${photo.id}/file`, master)).status).toBe(404)
      expect((await call('DELETE', `/smartsafe/evidence/${photo.id}`, master.headers)).status).toBe(204)
    })
  })
})
