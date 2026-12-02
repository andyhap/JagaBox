// Runs against a real PostgreSQL database. See the note at the top of routes/auth.test.ts.
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createPrismaClient } from '../lib/db'
import { deleteExpiredRecords } from './cleanup'

const databaseUrl = process.env.TEST_DATABASE_URL
const usableDatabase = databaseUrl !== undefined && /_test(\?.*)?$/.test(databaseUrl)

describe.skipIf(!usableDatabase)('deleteExpiredRecords', () => {
  const db = createPrismaClient(databaseUrl ?? '')
  const DAY_MS = 24 * 60 * 60 * 1000
  const now = new Date()
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS)
  const daysAhead = (days: number) => new Date(now.getTime() + days * DAY_MS)

  let userId = ''

  const createSession = (tokenHash: string, data: { expiresAt: Date; revokedAt?: Date }) =>
    db.session.create({ data: { userId, tokenHash, clientType: 'web', ...data } })

  const createChallenge = (createdAt: Date) =>
    db.passwordRecoveryChallenge.create({
      data: { userId, codeHash: 'hash', expiresAt: daysAhead(1), createdAt },
    })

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
    const user = await db.user.create({
      data: { name: 'Test', email: 'test@example.com', passwordHash: 'hash', role: 'member' },
    })
    userId = user.id
  })

  afterAll(async () => {
    await clearTables()
    await db.$disconnect()
  })

  test('removes sessions 30 days after they expire or are revoked', async () => {
    await createSession('expired-long-ago', { expiresAt: daysAgo(31) })
    await createSession('revoked-long-ago', { expiresAt: daysAhead(1), revokedAt: daysAgo(31) })

    expect(await deleteExpiredRecords(db, now)).toMatchObject({ sessions: 2 })
    expect(await db.session.count()).toBe(0)
  })

  test('keeps active sessions and recent history', async () => {
    await createSession('active', { expiresAt: daysAhead(7) })
    await createSession('expired-recently', { expiresAt: daysAgo(29) })
    await createSession('revoked-recently', { expiresAt: daysAhead(7), revokedAt: daysAgo(29) })

    expect(await deleteExpiredRecords(db, now)).toMatchObject({ sessions: 0 })
    expect(await db.session.count()).toBe(3)
  })

  test('removes recovery challenges after a day and keeps newer ones', async () => {
    await createChallenge(daysAgo(2))
    const recent = await createChallenge(new Date(now.getTime() - 60_000))

    expect(await deleteExpiredRecords(db, now)).toMatchObject({ challenges: 1 })
    expect((await db.passwordRecoveryChallenge.findFirstOrThrow()).id).toBe(recent.id)
  })

  test('never removes accounts, including deactivated ones', async () => {
    await db.user.update({ where: { id: userId }, data: { isActive: false, deletedAt: daysAgo(400) } })
    await createSession('old', { expiresAt: daysAgo(400) })

    await deleteExpiredRecords(db, now)
    expect(await db.user.count()).toBe(1)
  })
})
