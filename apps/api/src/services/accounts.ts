import { Prisma } from '../generated/prisma/client'
import type { PrismaClient } from '../generated/prisma/client'
import { normalizeEmail, normalizeName } from '../lib/accounts'
import { recordAudit } from '../lib/audit'
import { ApiError } from '../lib/errors'
import { generateTemporaryPassword, hashPassword } from '../lib/password'

const TEMPORARY_PASSWORD_MS = 24 * 60 * 60 * 1000

const ACCOUNT_FIELDS = {
  id: true,
  name: true,
  email: true,
  role: true,
  mustChangePassword: true,
  tempPasswordExpiresAt: true,
  createdAt: true,
} as const

export function listAccounts(db: PrismaClient) {
  return db.user.findMany({
    where: { deletedAt: null, isActive: true },
    select: ACCOUNT_FIELDS,
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
  })
}

export async function createMember(
  db: PrismaClient,
  masterId: string,
  { name, email }: { name: string; email: string },
  now = new Date(),
) {
  const temporaryPassword = generateTemporaryPassword()

  try {
    const passwordHash = await hashPassword(temporaryPassword)
    const account = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name: normalizeName(name),
          email: normalizeEmail(email),
          passwordHash,
          role: 'member',
          mustChangePassword: true,
          tempPasswordExpiresAt: new Date(now.getTime() + TEMPORARY_PASSWORD_MS),
          createdByUserId: masterId,
        },
        select: ACCOUNT_FIELDS,
      })
      await recordAudit(tx, { action: 'member.created', actorUserId: masterId, targetUserId: created.id })
      return created
    })
    return { account, temporaryPassword }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ApiError(409, 'email_taken', 'This email is already used by an active account.', {
        email: 'This email is already in use.',
      })
    }
    throw error
  }
}

const accountNotFound = () => new ApiError(404, 'not_found', 'The account was not found.')

export async function deactivateMember(
  db: PrismaClient,
  masterId: string,
  accountId: string,
  now = new Date(),
): Promise<void> {
  await db.$transaction(async (tx) => {
    const target = await tx.user.findFirst({
      where: { id: accountId, deletedAt: null },
      select: { role: true },
    })
    if (!target) throw accountNotFound()
    if (target.role !== 'member') {
      throw new ApiError(403, 'master_protected', 'The Master account cannot be removed.')
    }

    // The conditions repeat so a parallel request deactivates the account only once.
    const { count } = await tx.user.updateMany({
      where: { id: accountId, role: 'member', deletedAt: null },
      data: { isActive: false, deletedAt: now },
    })
    if (count === 0) throw accountNotFound()

    const revoked = await tx.session.updateMany({
      where: { userId: accountId, revokedAt: null },
      data: { revokedAt: now },
    })
    await recordAudit(tx, {
      action: 'member.deactivated',
      actorUserId: masterId,
      targetUserId: accountId,
      metadata: { revoked_sessions: revoked.count },
    })
  })
}
