import type { PrismaClient } from '../generated/prisma/client'
import { normalizeName } from '../lib/accounts'
import { recordAudit } from '../lib/audit'
import { ApiError, validationError } from '../lib/errors'
import { hashPassword, verifyPassword } from '../lib/password'

const PROFILE_FIELDS = { id: true, name: true, email: true, role: true } as const

export function updateName(db: PrismaClient, userId: string, name: string) {
  return db.$transaction(async (tx) => {
    const profile = await tx.user.update({
      where: { id: userId },
      data: { name: normalizeName(name) },
      select: PROFILE_FIELDS,
    })
    await recordAudit(tx, {
      action: 'profile.updated',
      actorUserId: userId,
      targetUserId: userId,
      metadata: { fields: ['name'] },
    })
    return profile
  })
}

export type PasswordChange = {
  userId: string
  sessionId: string
  currentPassword: string
  newPassword: string
}

/** Replaces the password, clears the temporary state, and revokes every other session. */
export async function changePassword(
  db: PrismaClient,
  { userId, sessionId, currentPassword, newPassword }: PasswordChange,
  now = new Date(),
): Promise<void> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true, mustChangePassword: true, tempPasswordExpiresAt: true },
  })

  // A session can outlive the temporary password it was opened with.
  const { mustChangePassword, tempPasswordExpiresAt } = user
  if (mustChangePassword && !(tempPasswordExpiresAt && tempPasswordExpiresAt > now)) {
    throw new ApiError(403, 'temporary_password_expired', 'Your temporary password has expired. Ask the Master for a new account.')
  }

  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw validationError({ current_password: 'The current password is incorrect.' })
  }
  if (await verifyPassword(newPassword, user.passwordHash)) {
    throw validationError({ new_password: 'Use a different password.' })
  }

  const passwordHash = await hashPassword(newPassword)
  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash, mustChangePassword: false, tempPasswordExpiresAt: null },
    })
    const revoked = await tx.session.updateMany({
      where: { userId, id: { not: sessionId }, revokedAt: null },
      data: { revokedAt: now },
    })
    // A code or grant issued for the old password must not replace the new one.
    await tx.passwordRecoveryChallenge.updateMany({ where: { userId, usedAt: null }, data: { usedAt: now } })
    await recordAudit(tx, {
      action: 'password.changed',
      actorUserId: userId,
      targetUserId: userId,
      metadata: { temporary_password: mustChangePassword, revoked_sessions: revoked.count },
    })
  })
}
