// Runs against a real PostgreSQL database. See the note at the top of auth.test.ts.
import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { createApp } from '../app'
import { createPrismaClient } from '../lib/db'
import type { ErrorBody } from '../lib/errors'
import type { RecoveryEmail } from '../lib/mailer'
import { MailDeliveryError } from '../lib/mailer'
import { hashPassword, verifyPassword } from '../lib/password'
import { SESSION_COOKIE } from '../lib/session-guard'
import { authRoutes } from './auth'
import { profileRoutes } from './profile'
import { recoveryRoutes, runDetached } from './recovery'
import type { BackgroundTask } from './recovery'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

describe.skipIf(!usableDatabase)('password recovery routes', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const email = 'hana@example.com'
  const name = 'Hana Pertiwi'
  const oldPassword = 'correct horse battery'
  const newPassword = 'a brand new passphrase'
  const oldHash = hashPassword(oldPassword)

  let clock = Date.now()
  let sent: RecoveryEmail[] = []
  let tasks: Promise<unknown>[] = []
  let mailFailure: Error | undefined

  const collectTask = (task: BackgroundTask) => {
    tasks.push(task())
  }

  const buildApp = (runInBackground: (task: BackgroundTask) => void = collectTask) =>
    createApp()
      .use(authRoutes({ db, secureCookies: true }))
      .use(profileRoutes({ db }))
      .use(
        recoveryRoutes({
          db,
          runInBackground,
          trustedProxyIpHeader: 'x-real-ip',
          now: () => clock,
          mailer: async (message) => {
            if (mailFailure) throw mailFailure
            sent.push(message)
          },
        }),
      )

  let app = buildApp()

  const post = (path: string, body: unknown, ip = '10.0.0.1') =>
    app.handle(
      new Request(`http://localhost/api/v1/auth${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-real-ip': ip },
        body: JSON.stringify(body),
      }),
    )

  const requestCode = async (body: { name: string; email: string } = { name, email }, ip?: string) => {
    const response = await post('/password-recovery/request-code', body, ip)
    await Promise.all(tasks)
    return response
  }

  const verify = (code: string, ip?: string, target = email) =>
    post('/password-recovery/verify-code', { email: target, code }, ip)

  const reset = (recovery_grant: string, password = newPassword) =>
    post('/password-recovery/reset', { recovery_grant, new_password: password, confirm_password: password })

  const latestCode = () => sent.at(-1)?.code ?? ''
  const wrongCode = () => (latestCode() === '000000' ? '000001' : '000000')
  const errorOf = async (response: Response) => ((await response.json()) as ErrorBody).error

  const createUser = async (data: Record<string, unknown> = {}) =>
    db.user.create({ data: { name, email, passwordHash: await oldHash, role: 'member', ...data } })

  const grantFor = async () => {
    await requestCode()
    const response = await verify(latestCode())
    return ((await response.json()) as { recovery_grant: string }).recovery_grant
  }

  const clearTables = async () => {
    await db.passwordRecoveryChallenge.deleteMany()
    await db.safePin.deleteMany()
    await db.accountAuditLog.deleteMany()
    await db.session.deleteMany()
    await db.user.updateMany({ data: { createdByUserId: null } })
    await db.user.deleteMany()
  }

  beforeEach(async () => {
    await clearTables()
    clock = Date.now()
    sent = []
    tasks = []
    mailFailure = undefined
    app = buildApp()
  })

  afterAll(async () => {
    await clearTables()
    await db.$disconnect()
  })

  describe('request-code', () => {
    test('emails a 6-digit code and stores only its hash', async () => {
      await createUser()
      const response = await requestCode()
      const challenge = await db.passwordRecoveryChallenge.findFirstOrThrow()

      expect(response.status).toBe(202)
      expect(await response.json()).toEqual({ resend_after_seconds: 60 })
      expect(sent).toHaveLength(1)
      expect(sent[0]?.to).toBe(email)
      expect(latestCode()).toMatch(/^\d{6}$/)
      expect(challenge.codeHash).toStartWith('$argon2id$')
      expect(challenge.codeHash).not.toContain(latestCode())
      expect(challenge.expiresAt.getTime() - Date.now()).toBeGreaterThan(9 * 60 * 1000)
      expect(challenge.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(10 * 60 * 1000)
    })

    test('accepts a name typed with different case and spacing', async () => {
      await createUser()
      await requestCode({ name: '  hana   PERTIWI ', email: ' HANA@example.com ' })
      expect(sent).toHaveLength(1)
    })

    test('answers the same whether or not anything is sent', async () => {
      await createUser()
      await createUser({ email: 'gone@example.com', isActive: false, deletedAt: new Date() })
      await createUser({
        email: 'temp@example.com',
        mustChangePassword: true,
        tempPasswordExpiresAt: new Date(Date.now() + 60_000),
      })

      const responses = await Promise.all([
        requestCode({ name: 'Someone Else', email }),
        requestCode({ name, email: 'nobody@example.com' }),
        requestCode({ name, email: 'gone@example.com' }),
        requestCode({ name, email: 'temp@example.com' }),
      ])
      const bodies = await Promise.all(responses.map((response) => response.text()))

      expect(responses.map((response) => response.status)).toEqual([202, 202, 202, 202])
      expect(new Set(bodies).size).toBe(1)
      expect(sent).toEqual([])
      expect(await db.passwordRecoveryChallenge.count()).toBe(0)
    })

    test('a failed delivery does not change the response or log the address', async () => {
      await createUser()
      const logged = Promise.withResolvers<string>()
      const log = spyOn(console, 'error').mockImplementation((message: unknown) => logged.resolve(String(message)))
      mailFailure = new MailDeliveryError(403)

      app = buildApp(runDetached)
      const response = await requestCode()
      const line = await logged.promise
      log.mockRestore()

      expect(response.status).toBe(202)
      expect(line).toBe('Password recovery email failed: Resend responded with status 403.')
    })

    test('allows one request per email per minute, for any email', async () => {
      await createUser()
      await requestCode()
      const blocked = await requestCode()
      const unregistered = await requestCode({ name, email: 'nobody@example.com' })
      const unregisteredAgain = await requestCode({ name, email: 'nobody@example.com' })

      expect(blocked.status).toBe(429)
      expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
      expect(unregistered.status).toBe(202)
      expect(unregisteredAgain.status).toBe(429)
      expect(sent).toHaveLength(1)
    })

    test('allows 5 requests per hour per email, even from different IPs', async () => {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        expect((await requestCode({ name, email }, `10.0.0.${attempt}`)).status).toBe(202)
        clock += 61_000
      }
      expect((await requestCode({ name, email }, '10.0.0.9')).status).toBe(429)
    })

    test('allows 5 requests per hour per IP, across emails', async () => {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        expect((await requestCode({ name, email: `u${attempt}@example.com` }, '10.0.1.1')).status).toBe(202)
      }
      expect((await requestCode({ name, email: 'another@example.com' }, '10.0.1.1')).status).toBe(429)
    })

    test('rejects a malformed email without counting it', async () => {
      const response = await requestCode({ name, email: 'not-an-email' })
      expect(response.status).toBe(422)
      expect((await requestCode()).status).toBe(202)
    })

    test('only the newest code works', async () => {
      await createUser()
      await requestCode()
      const first = latestCode()
      clock += 61_000
      await requestCode()

      if (first !== latestCode()) expect((await verify(first)).status).toBe(422)
      expect((await verify(latestCode())).status).toBe(200)
    })

    test('an older code does not come back after the newest one is used up', async () => {
      await createUser()
      await requestCode()
      const first = latestCode()
      clock += 61_000
      await requestCode()

      const wrong = [first, latestCode()].includes('000000') ? '999999' : '000000'
      for (let attempt = 0; attempt < 5; attempt += 1) await verify(wrong)

      expect((await verify(first)).status).toBe(422)
    })
  })

  describe('verify-code', () => {
    test('a correct code returns a one-time grant and creates no session', async () => {
      await createUser()
      const grant = await grantFor()

      expect(grant).toBeString()
      expect(await db.session.count()).toBe(0)
      const challenge = await db.passwordRecoveryChallenge.findFirstOrThrow()
      expect(challenge.grantHash).not.toBe(grant)
      expect(challenge.verifiedAt).not.toBeNull()
    })

    test('a used code cannot be verified twice', async () => {
      await createUser()
      await requestCode()
      const code = latestCode()

      expect((await verify(code)).status).toBe(200)
      expect((await verify(code)).status).toBe(422)
    })

    test('every failure looks the same', async () => {
      await createUser()
      await requestCode()
      const wrong = await verify(wrongCode())
      const unknown = await verify('123456', undefined, 'nobody@example.com')

      expect(wrong.status).toBe(422)
      expect(unknown.status).toBe(422)
      expect(await wrong.text()).toBe(await unknown.text())
    })

    test('an expired code is refused', async () => {
      await createUser()
      await requestCode()
      await db.passwordRecoveryChallenge.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
      expect((await verify(latestCode())).status).toBe(422)
    })

    test('the right code stops working after 5 wrong attempts', async () => {
      await createUser()
      await requestCode()
      for (let attempt = 0; attempt < 5; attempt += 1) expect((await verify(wrongCode())).status).toBe(422)

      expect((await verify(latestCode())).status).toBe(422)
      expect((await db.passwordRecoveryChallenge.findFirstOrThrow()).attemptCount).toBe(5)
    })

    test('parallel guesses cannot pass the 5-attempt limit', async () => {
      await createUser()
      await requestCode()
      await Promise.all(Array.from({ length: 8 }, (_, index) => verify(wrongCode(), `10.2.0.${index}`)))
      expect((await db.passwordRecoveryChallenge.findFirstOrThrow()).attemptCount).toBeLessThanOrEqual(5)
    })

    test('limits one IP to 20 attempts per 15 minutes', async () => {
      for (let attempt = 0; attempt < 20; attempt += 1) await verify('123456', '10.3.0.1')
      expect((await verify('123456', '10.3.0.1')).status).toBe(429)
    })

    test('rejects a code that is not 6 digits', async () => {
      expect((await verify('12345')).status).toBe(422)
      expect((await verify('abcdef')).status).toBe(422)
    })
  })

  describe('reset', () => {
    test('sets the password and revokes every session', async () => {
      const user = await createUser()
      const login = await post('/login', { email, password: oldPassword })
      const cookie = login.headers.getSetCookie().find((value) => value.startsWith(`${SESSION_COOKIE}=`)) ?? ''
      expect(cookie).not.toBe('')

      const response = await reset(await grantFor())
      const updated = await db.user.findUniqueOrThrow({ where: { id: user.id } })

      expect(response.status).toBe(204)
      expect(await verifyPassword(newPassword, updated.passwordHash)).toBe(true)
      expect(await db.session.count({ where: { revokedAt: null } })).toBe(0)
      expect((await post('/login', { email, password: oldPassword })).status).toBe(401)

      // No signed-in user acted, so the entry has no actor.
      const entries = await db.accountAuditLog.findMany({
        select: { action: true, actorUserId: true, targetUserId: true, metadata: true },
      })
      expect(entries).toEqual([
        { action: 'password.reset', actorUserId: null, targetUserId: user.id, metadata: { revoked_sessions: 1 } },
      ])
    })

    test('the new password signs in and no session was created by the reset', async () => {
      await createUser()
      await reset(await grantFor())

      expect(await db.session.count()).toBe(0)
      expect((await post('/login', { email, password: newPassword })).status).toBe(200)
    })

    test('a grant works only once', async () => {
      await createUser()
      const grant = await grantFor()

      expect((await reset(grant)).status).toBe(204)
      const again = await reset(grant, 'another long passphrase')
      expect(again.status).toBe(422)
      expect((await errorOf(again)).code).toBe('invalid_grant')
    })

    test('parallel resets with one grant apply only once', async () => {
      await createUser()
      const grant = await grantFor()
      const responses = await Promise.all([reset(grant), reset(grant, 'another long passphrase')])
      expect(responses.map((response) => response.status).sort()).toEqual([204, 422])
      expect(await db.accountAuditLog.count({ where: { action: 'password.reset' } })).toBe(1)
    })

    test('expired and invented grants are refused', async () => {
      const user = await createUser()
      const grant = await grantFor()
      await db.passwordRecoveryChallenge.updateMany({ data: { grantExpiresAt: new Date(Date.now() - 1000) } })

      expect((await reset(grant)).status).toBe(422)
      expect((await reset('a'.repeat(43))).status).toBe(422)
      expect((await reset('short')).status).toBe(422)
      const unchanged = await db.user.findUniqueOrThrow({ where: { id: user.id } })
      expect(await verifyPassword(oldPassword, unchanged.passwordHash)).toBe(true)
    })

    test('a grant lasts 10 minutes', async () => {
      await createUser()
      await grantFor()
      const { grantExpiresAt } = await db.passwordRecoveryChallenge.findFirstOrThrow()
      const minutesLeft = ((grantExpiresAt?.getTime() ?? 0) - Date.now()) / 60_000
      expect(Math.round(minutesLeft)).toBe(10)
    })

    test('a grant stops working when the account is deactivated', async () => {
      const user = await createUser()
      const grant = await grantFor()
      await db.user.update({ where: { id: user.id }, data: { isActive: false, deletedAt: new Date() } })
      expect((await reset(grant)).status).toBe(422)
    })

    test('enforces the password policy and keeps the grant usable', async () => {
      await createUser()
      const grant = await grantFor()
      const short = await reset(grant, 'too short')
      const mismatch = await post('/password-recovery/reset', {
        recovery_grant: grant,
        new_password: newPassword,
        confirm_password: 'something else entirely',
      })

      expect((await errorOf(short)).fields?.new_password).toBeString()
      expect((await errorOf(mismatch)).fields?.confirm_password).toBeString()
      expect((await reset(grant)).status).toBe(204)
    })
  })

  describe('after a normal password change', () => {
    const changePassword = async () => {
      const login = await post('/login', { email, password: oldPassword })
      const { csrf_token } = (await login.json()) as { csrf_token: string }
      const cookie = login.headers.getSetCookie().find((value) => value.startsWith(`${SESSION_COOKIE}=`)) ?? ''

      return app.handle(
        new Request('http://localhost/api/v1/profile/change-password', {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: cookie.split(';')[0] ?? '', 'x-csrf-token': csrf_token },
          body: JSON.stringify({
            current_password: oldPassword,
            new_password: newPassword,
            confirm_password: newPassword,
          }),
        }),
      )
    }

    test('a code issued before the change stops working', async () => {
      await createUser()
      await requestCode()
      const code = latestCode()

      expect((await changePassword()).status).toBe(204)
      expect((await verify(code)).status).toBe(422)
    })

    test('a grant issued before the change stops working', async () => {
      await createUser()
      const grant = await grantFor()

      expect((await changePassword()).status).toBe(204)
      expect((await reset(grant, 'another long passphrase')).status).toBe(422)
      expect((await post('/login', { email, password: newPassword })).status).toBe(200)
    })
  })

  describe('request format', () => {
    test('every route accepts only JSON', async () => {
      const send = (path: string) =>
        app.handle(
          new Request(`http://localhost/api/v1/auth/password-recovery/${path}`, {
            method: 'POST',
            headers: { 'content-type': 'text/plain' },
            body: JSON.stringify({ name, email, code: '123456', recovery_grant: 'x', new_password: 'x', confirm_password: 'x' }),
          }),
        )
      const responses = await Promise.all(['request-code', 'verify-code', 'reset'].map(send))
      expect(responses.map((response) => response.status)).toEqual([415, 415, 415])
    })
  })
})
