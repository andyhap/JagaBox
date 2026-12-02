// Runs against a real PostgreSQL database. See the note at the top of auth.test.ts.
import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import type { ErrorBody } from '../lib/errors'
import { hashPassword, verifyPassword } from '../lib/password'
import { SESSION_COOKIE } from '../lib/session-guard'
import { createMaster } from '../services/master-bootstrap'
import { accountRoutes } from './accounts'
import { authRoutes } from './auth'
import { profileRoutes } from './profile'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

type Credentials = { headers: Record<string, string>; userId: string }

describe.skipIf(!usableDatabase)('profile and account routes', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const password = 'correct horse battery'
  const newPassword = 'a brand new passphrase'
  const passwordHash = hashPassword(password)

  let clock = Date.now()

  const buildApp = () =>
    createApp()
      .use(authRoutes({ db, secureCookies: true, now: () => clock }))
      .use(profileRoutes({ db, now: () => clock }))
      .use(accountRoutes(db))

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

  const createUser = async (email: string, role: 'master' | 'member', data: Record<string, unknown> = {}) =>
    db.user.create({ data: { name: 'Test User', email, passwordHash: await passwordHash, role, ...data } })

  const signIn = async (email: string, secret = password): Promise<Credentials> => {
    const response = await call('POST', '/auth/login', {}, { email, password: secret })
    expect(response.status).toBe(200)
    const body = (await response.json()) as { csrf_token: string; user: { id: string } }
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith(`${SESSION_COOKIE}=`)) ?? ''
    return {
      headers: { cookie: cookie.split(';')[0] ?? '', 'x-csrf-token': body.csrf_token },
      userId: body.user.id,
    }
  }

  const master = async () => {
    await createUser('master@example.com', 'master')
    return signIn('master@example.com')
  }

  const member = async () => {
    await createUser('member@example.com', 'member')
    return signIn('member@example.com')
  }

  const changeBody = (current: string, next = newPassword, confirm = next) => ({
    current_password: current,
    new_password: next,
    confirm_password: confirm,
  })

  beforeEach(async () => {
    await db.safePin.deleteMany()
    await db.accountAuditLog.deleteMany()
    await db.session.deleteMany()
    await db.user.updateMany({ data: { createdByUserId: null } })
    await db.user.deleteMany()
    clock = Date.now()
    app = buildApp()
  })

  afterAll(() => db.$disconnect())

  describe('profile', () => {
    test('returns only safe fields for the signed-in user', async () => {
      const { headers, userId } = await member()
      const response = await call('GET', '/profile', headers)

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({
        id: userId,
        name: 'Test User',
        email: 'member@example.com',
        role: 'member',
      })
    })

    test('needs a session', async () => {
      expect((await call('GET', '/profile')).status).toBe(401)
    })

    test('Master can rename, with trimming', async () => {
      const { headers } = await master()
      const response = await call('PATCH', '/profile', headers, { name: '  New Name  ' })

      expect(response.status).toBe(200)
      expect(((await response.json()) as { name: string }).name).toBe('New Name')
    })

    test('email and role in the body are ignored', async () => {
      const { headers, userId } = await master()
      await call('PATCH', '/profile', headers, { name: 'Same', email: 'new@example.com', role: 'member' })
      const user = await db.user.findUniqueOrThrow({ where: { id: userId } })

      expect(user.email).toBe('master@example.com')
      expect(user.role).toBe('master')
    })

    test('Member cannot rename', async () => {
      const { headers, userId } = await member()
      const response = await call('PATCH', '/profile', headers, { name: 'New Name' })

      expect(response.status).toBe(403)
      expect((await errorOf(response)).code).toBe('forbidden')
      expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).name).toBe('Test User')
    })

    test('rejects blank and oversized names', async () => {
      const { headers } = await master()
      expect((await call('PATCH', '/profile', headers, { name: '   ' })).status).toBe(422)
      expect((await call('PATCH', '/profile', headers, { name: 'a'.repeat(101) })).status).toBe(422)
    })

    test('a cookie request without CSRF is refused', async () => {
      const { headers } = await master()
      const { cookie = '' } = headers
      expect((await call('PATCH', '/profile', { cookie }, { name: 'New Name' })).status).toBe(403)
    })
  })

  describe('change password', () => {
    test('replaces the password and keeps the current session', async () => {
      const { headers } = await member()
      const response = await call('POST', '/profile/change-password', headers, changeBody(password))

      expect(response.status).toBe(204)
      expect((await call('GET', '/profile', headers)).status).toBe(200)
      await signIn('member@example.com', newPassword)
      expect((await call('POST', '/auth/login', {}, { email: 'member@example.com', password })).status).toBe(401)
    })

    test('revokes other sessions', async () => {
      await createUser('member@example.com', 'member')
      const current = await signIn('member@example.com')
      const other = await signIn('member@example.com')

      await call('POST', '/profile/change-password', current.headers, changeBody(password))

      expect((await call('GET', '/profile', other.headers)).status).toBe(401)
      expect((await call('GET', '/profile', current.headers)).status).toBe(200)
    })

    test('a wrong current password changes nothing', async () => {
      const { headers, userId } = await member()
      const response = await call('POST', '/profile/change-password', headers, changeBody('not the password'))
      const user = await db.user.findUniqueOrThrow({ where: { id: userId } })

      expect(response.status).toBe(422)
      expect((await errorOf(response)).fields?.current_password).toBeString()
      expect(await verifyPassword(password, user.passwordHash)).toBe(true)
    })

    test('enforces the policy, confirmation, and a different password', async () => {
      const { headers } = await member()
      const change = async (body: ReturnType<typeof changeBody>) =>
        (await errorOf(await call('POST', '/profile/change-password', headers, body))).fields ?? {}

      expect((await change(changeBody(password, 'too short'))).new_password).toBeString()
      expect((await change(changeBody(password, 'a'.repeat(129)))).new_password).toBeString()
      expect((await change(changeBody(password, newPassword, 'something else entirely'))).confirm_password).toBeString()
      expect((await change(changeBody(password, password))).new_password).toBe('Use a different password.')
    })

    test('never echoes a submitted password', async () => {
      const { headers } = await member()
      const text = await (await call('POST', '/profile/change-password', headers, changeBody('leaked-guess-value'))).text()
      expect(text).not.toContain('leaked-guess-value')
    })

    test('limits guesses to 5 per 15 minutes', async () => {
      const { headers } = await member()
      const guess = () => call('POST', '/profile/change-password', headers, changeBody('not the password'))
      for (let attempt = 0; attempt < 5; attempt += 1) expect((await guess()).status).toBe(422)

      const blocked = await call('POST', '/profile/change-password', headers, changeBody(password))
      expect(blocked.status).toBe(429)
      expect(blocked.headers.get('retry-after')).not.toBeNull()

      clock += 15 * 60 * 1000
      expect((await call('POST', '/profile/change-password', headers, changeBody(password))).status).toBe(204)
    })
  })

  describe('temporary password flow', () => {
    test('Master creates a Member, who must change the password before using the app', async () => {
      const { headers } = await master()
      const created = await call('POST', '/accounts', headers, { name: 'New Member', email: ' New@Example.com ' })
      const { account, temporary_password } = (await created.json()) as {
        account: { email: string; must_change_password: boolean; temp_password_expires_at: string }
        temporary_password: string
      }

      expect(created.status).toBe(201)
      expect(created.headers.get('cache-control')).toBe('no-store')
      expect(account.email).toBe('new@example.com')
      expect(account.must_change_password).toBe(true)
      expect(temporary_password.length).toBeGreaterThanOrEqual(12)
      const hoursLeft = (new Date(account.temp_password_expires_at).getTime() - Date.now()) / 3_600_000
      expect(Math.round(hoursLeft)).toBe(24)

      const session = await signIn('new@example.com', temporary_password)
      const gated = await call('GET', '/profile', session.headers)
      expect(gated.status).toBe(403)
      expect((await errorOf(gated)).code).toBe('password_change_required')

      const changed = await call('POST', '/profile/change-password', session.headers, changeBody(temporary_password))
      expect(changed.status).toBe(204)
      expect((await call('GET', '/profile', session.headers)).status).toBe(200)

      const user = await db.user.findFirstOrThrow({ where: { email: 'new@example.com' } })
      expect(user.mustChangePassword).toBe(false)
      expect(user.tempPasswordExpiresAt).toBeNull()
    })

    test('the temporary password is stored only as a hash and never listed', async () => {
      const { headers } = await master()
      const created = await call('POST', '/accounts', headers, { name: 'New Member', email: 'new@example.com' })
      const { temporary_password } = (await created.json()) as { temporary_password: string }

      const user = await db.user.findFirstOrThrow({ where: { email: 'new@example.com' } })
      const listing = await (await call('GET', '/accounts', headers)).text()

      expect(user.passwordHash).toStartWith('$argon2id$')
      expect(user.passwordHash).not.toContain(temporary_password)
      expect(listing).not.toContain(temporary_password)
      expect(listing).not.toContain('argon2id')
    })

    test('nothing logs the temporary password', async () => {
      const { headers } = await master()
      const spies = [spyOn(console, 'log'), spyOn(console, 'error'), spyOn(console, 'info'), spyOn(console, 'warn')]
      const created = await call('POST', '/accounts', headers, { name: 'New Member', email: 'new@example.com' })
      const { temporary_password } = (await created.json()) as { temporary_password: string }
      const logged = spies.flatMap((spy) => spy.mock.calls.flat()).join(' ')
      for (const spy of spies) spy.mockRestore()

      expect(logged).not.toContain(temporary_password)
    })

    test('a session cannot finish the change after the temporary password expires', async () => {
      await createUser('member@example.com', 'member', {
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(Date.now() + 60_000),
      })
      const { headers, userId } = await signIn('member@example.com')
      await db.user.update({ where: { id: userId }, data: { tempPasswordExpiresAt: new Date(Date.now() - 1000) } })

      const response = await call('POST', '/profile/change-password', headers, changeBody(password))
      expect(response.status).toBe(403)
      expect((await errorOf(response)).code).toBe('temporary_password_expired')
    })

    test('a client role is ignored when creating an account', async () => {
      const { headers } = await master()
      const created = await call('POST', '/accounts', headers, {
        name: 'New Member',
        email: 'new@example.com',
        role: 'master',
      })
      expect(created.status).toBe(201)
      expect((await db.user.findFirstOrThrow({ where: { email: 'new@example.com' } })).role).toBe('member')
    })
  })

  describe('account management', () => {
    test('Master lists active accounts, Master first', async () => {
      const { headers } = await master()
      await createUser('member@example.com', 'member')
      await createUser('gone@example.com', 'member', { isActive: false, deletedAt: new Date() })

      const response = await call('GET', '/accounts', headers)
      const { accounts } = (await response.json()) as { accounts: { email: string; role: string }[] }

      expect(response.status).toBe(200)
      expect(accounts.map(({ email }) => email)).toEqual(['master@example.com', 'member@example.com'])
    })

    test('Member is refused on every account route', async () => {
      const { headers, userId } = await member()
      const responses = await Promise.all([
        call('GET', '/accounts', headers),
        call('POST', '/accounts', headers, { name: 'Someone', email: 'someone@example.com' }),
        call('DELETE', `/accounts/${userId}`, headers),
      ])

      expect(responses.map((response) => response.status)).toEqual([403, 403, 403])
      expect(await db.user.count()).toBe(1)
      expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).deletedAt).toBeNull()
    })

    test('a signed-out caller is refused', async () => {
      const responses = await Promise.all([
        call('GET', '/accounts'),
        call('POST', '/accounts', {}, { name: 'Someone', email: 'someone@example.com' }),
        call('DELETE', '/accounts/00000000-0000-4000-8000-000000000000'),
      ])
      expect(responses.map((response) => response.status)).toEqual([401, 401, 401])
    })

    test('a duplicate active email returns 409', async () => {
      const { headers } = await master()
      await createUser('member@example.com', 'member')
      const response = await call('POST', '/accounts', headers, { name: 'Other', email: 'MEMBER@example.com' })

      expect(response.status).toBe(409)
      expect((await errorOf(response)).code).toBe('email_taken')
    })

    test('the Master email cannot be reused', async () => {
      const { headers } = await master()
      const response = await call('POST', '/accounts', headers, { name: 'Other', email: 'master@example.com' })
      expect(response.status).toBe(409)
    })

    test('rejects invalid name and email', async () => {
      const { headers } = await master()
      const response = await call('POST', '/accounts', headers, { name: ' ', email: 'not-an-email' })
      const { fields } = await errorOf(response)

      expect(response.status).toBe(422)
      expect(fields?.name).toBeString()
      expect(fields?.email).toBeString()
    })

    test('removing a Member soft-deletes it and ends its sessions', async () => {
      const { headers } = await master()
      await createUser('member@example.com', 'member')
      const target = await signIn('member@example.com')

      const response = await call('DELETE', `/accounts/${target.userId}`, headers)
      const user = await db.user.findUniqueOrThrow({ where: { id: target.userId } })

      expect(response.status).toBe(204)
      expect(user.deletedAt).not.toBeNull()
      expect(user.isActive).toBe(false)
      expect(await db.session.count({ where: { userId: target.userId, revokedAt: null } })).toBe(0)
      expect((await call('GET', '/profile', target.headers)).status).toBe(401)
      expect((await call('POST', '/auth/login', {}, { email: 'member@example.com', password })).status).toBe(401)
    })

    test('a removed email can be used again', async () => {
      const { headers } = await master()
      const { id } = await createUser('member@example.com', 'member')
      await call('DELETE', `/accounts/${id}`, headers)

      const response = await call('POST', '/accounts', headers, { name: 'Back', email: 'member@example.com' })
      expect(response.status).toBe(201)
    })

    test('the Master cannot be removed, by itself or otherwise', async () => {
      const { headers, userId } = await master()
      const response = await call('DELETE', `/accounts/${userId}`, headers)

      expect(response.status).toBe(403)
      expect((await errorOf(response)).code).toBe('master_protected')
      expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).deletedAt).toBeNull()
    })

    test('unknown, already removed, and malformed targets are handled', async () => {
      const { headers } = await master()
      const { id } = await createUser('gone@example.com', 'member', { isActive: false, deletedAt: new Date() })

      expect((await call('DELETE', '/accounts/00000000-0000-4000-8000-000000000000', headers)).status).toBe(404)
      expect((await call('DELETE', `/accounts/${id}`, headers)).status).toBe(404)
      expect((await call('DELETE', '/accounts/not-a-uuid', headers)).status).toBe(422)
    })

    test('two parallel removals both end safely', async () => {
      const { headers } = await master()
      const { id } = await createUser('member@example.com', 'member')
      const responses = await Promise.all([
        call('DELETE', `/accounts/${id}`, headers),
        call('DELETE', `/accounts/${id}`, headers),
      ])

      expect(responses.map((response) => response.status).sort()).toEqual([204, 404])
    })
  })

  describe('audit log', () => {
    const entries = () =>
      db.accountAuditLog.findMany({
        orderBy: { createdAt: 'asc' },
        select: { action: true, actorUserId: true, targetUserId: true, metadata: true },
      })

    test('records a Member from creation to removal, without secrets', async () => {
      const { headers, userId: masterId } = await master()
      const created = await call('POST', '/accounts', headers, { name: 'New Member', email: 'new@example.com' })
      const { account, temporary_password } = (await created.json()) as {
        account: { id: string }
        temporary_password: string
      }

      const session = await signIn('new@example.com', temporary_password)
      await call('POST', '/profile/change-password', session.headers, changeBody(temporary_password))
      await signIn('new@example.com', newPassword)
      expect((await call('DELETE', `/accounts/${account.id}`, headers)).status).toBe(204)

      expect(await entries()).toEqual([
        { action: 'member.created', actorUserId: masterId, targetUserId: account.id, metadata: null },
        {
          action: 'password.changed',
          actorUserId: account.id,
          targetUserId: account.id,
          metadata: { temporary_password: true, revoked_sessions: 0 },
        },
        {
          action: 'member.deactivated',
          actorUserId: masterId,
          targetUserId: account.id,
          metadata: { revoked_sessions: 2 },
        },
      ])
      const stored = JSON.stringify(await db.accountAuditLog.findMany())
      expect(stored).not.toContain(temporary_password)
      expect(stored).not.toContain(newPassword)
      expect(stored).not.toContain('new@example.com')
    })

    test('records a rename by field name only', async () => {
      const { headers, userId } = await master()
      await call('PATCH', '/profile', headers, { name: 'Secret Name' })

      expect(await entries()).toEqual([
        { action: 'profile.updated', actorUserId: userId, targetUserId: userId, metadata: { fields: ['name'] } },
      ])
    })

    test('a refused change writes nothing', async () => {
      const { headers } = await master()
      const { id } = await createUser('member@example.com', 'member')
      await call('POST', '/accounts', headers, { name: 'Dup', email: 'member@example.com' })
      await call('POST', '/profile/change-password', headers, changeBody('wrong password'))
      await call('DELETE', `/accounts/${id}`, (await signIn('member@example.com')).headers)

      expect(await db.accountAuditLog.count()).toBe(0)
    })

    test('the create-master command records the Master without an actor', async () => {
      await createMaster(db, { name: 'First Master', email: 'first@example.com', password })
      const { id } = await db.user.findFirstOrThrow({ where: { email: 'first@example.com' } })

      expect(await entries()).toEqual([
        { action: 'master.created', actorUserId: null, targetUserId: id, metadata: null },
      ])
    })
  })
})
