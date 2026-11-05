import { randomInt } from 'node:crypto'
import type { PrismaClient } from '../generated/prisma/client'
import { namesMatch, normalizeEmail } from '../lib/accounts'
import type { RecoveryMailer } from '../lib/mailer'
import { getDecoyHash, hashPassword, verifyPassword } from '../lib/password'
import { generateSessionToken, hashSessionToken, isSessionToken } from '../lib/session-token'
import { recordAudit } from '../lib/audit'

const CODE_LIFETIME_MS = 10 * 60 * 1000
const GRANT_LIFETIME_MS = 10 * 60 * 1000
const MAX_CODE_ATTEMPTS = 5

const activeUser = { isActive: true, deletedAt: null } as const

function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

/**
 * Runs after the response is sent, so its duration reveals nothing. Nothing is
 * sent for an unknown email, a different name, or an account that still has a
 * temporary password, which only the Master can replace.
 */
export async function issueRecoveryCode(
  db: PrismaClient,
  mailer: RecoveryMailer,
  { name, email }: { name: string; email: string },
  now = new Date(),
): Promise<void> {
  const user = await db.user.findFirst({
    where: { email: normalizeEmail(email), mustChangePassword: false, ...activeUser },
    select: { id: true, name: true, email: true },
  })
  if (!user || !namesMatch(user.name, name)) return

  const code = generateCode()
  const codeHash = await hashPassword(code)

  // A newer code replaces any earlier one.
  await db.$transaction([
    db.passwordRecoveryChallenge.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } }),
    db.passwordRecoveryChallenge.create({
      data: { userId: user.id, codeHash, expiresAt: new Date(now.getTime() + CODE_LIFETIME_MS) },
    }),
  ])

  await mailer({ to: user.email, code })
}

/** Returns a one-time grant, or undefined for every failure so the causes look the same. */
export async function verifyRecoveryCode(
  db: PrismaClient,
  { email, code }: { email: string; code: string },
  now = new Date(),
): Promise<string | undefined> {
  const challenge = await db.passwordRecoveryChallenge.findFirst({
    where: {
      usedAt: null,
      verifiedAt: null,
      expiresAt: { gt: now },
      attemptCount: { lt: MAX_CODE_ATTEMPTS },
      user: { email: normalizeEmail(email), ...activeUser },
    },
    orderBy: { createdAt: 'desc' },
    select: { id: true, codeHash: true },
  })

  const matches = await verifyPassword(code, challenge?.codeHash ?? (await getDecoyHash()))
  if (!challenge) return undefined

  // Counted in the database, so parallel guesses cannot pass the limit.
  const { count } = await db.passwordRecoveryChallenge.updateMany({
    where: { id: challenge.id, usedAt: null, verifiedAt: null, attemptCount: { lt: MAX_CODE_ATTEMPTS } },
    data: { attemptCount: { increment: 1 } },
  })
  if (count === 0 || !matches) return undefined

  const grant = generateSessionToken()
  const granted = await db.passwordRecoveryChallenge.updateMany({
    where: { id: challenge.id, usedAt: null, verifiedAt: null },
    data: {
      verifiedAt: now,
      grantHash: hashSessionToken(grant),
      grantExpiresAt: new Date(now.getTime() + GRANT_LIFETIME_MS),
    },
  })
  return granted.count === 1 ? grant : undefined
}

/** Sets the password and ends every session, because someone else may hold the account. */
export async function resetPassword(
  db: PrismaClient,
  { grant, newPassword }: { grant: string; newPassword: string },
  now = new Date(),
): Promise<boolean> {
  if (!isSessionToken(grant)) return false

  const challenge = await db.passwordRecoveryChallenge.findFirst({
    where: {
      grantHash: hashSessionToken(grant),
      usedAt: null,
      grantExpiresAt: { gt: now },
      user: activeUser,
    },
    select: { id: true, userId: true },
  })
  if (!challenge) return false

  const { id, userId } = challenge
  const passwordHash = await hashPassword(newPassword)

  return db.$transaction(async (tx) => {
    const { count } = await tx.passwordRecoveryChallenge.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: now },
    })
    if (count === 0) return false

    await tx.user.update({ where: { id: userId }, data: { passwordHash } })
    const revoked = await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } })
    // No signed-in user acted: whoever reset it proved access to the account's email.
    await recordAudit(tx, {
      action: 'password.reset',
      actorUserId: null,
      targetUserId: userId,
      metadata: { revoked_sessions: revoked.count },
    })
    return true
  })
}
