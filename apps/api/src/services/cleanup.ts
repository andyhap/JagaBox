import type { PrismaClient } from '../generated/prisma/client'

const DAY_MS = 24 * 60 * 60 * 1000
// Kept for a while so a recent sign-in history can still be inspected.
const SESSION_RETENTION_MS = 30 * DAY_MS
// A code and its grant are dead within 20 minutes, so one day is already generous.
const CHALLENGE_RETENTION_MS = DAY_MS
// Decided by the project owner on 7 Nov 2026 (docs/system-design/database.md, section 2.10).
const DELIVERY_RETENTION_MS = 90 * DAY_MS

/** Removes rows that can no longer be used. Accounts are never touched. */
export async function deleteExpiredRecords(db: PrismaClient, now = new Date()) {
  const sessionCutoff = new Date(now.getTime() - SESSION_RETENTION_MS)
  const challengeCutoff = new Date(now.getTime() - CHALLENGE_RETENTION_MS)
  const deliveryCutoff = new Date(now.getTime() - DELIVERY_RETENTION_MS)

  const sessions = await db.session.deleteMany({
    where: { OR: [{ expiresAt: { lt: sessionCutoff } }, { revokedAt: { lt: sessionCutoff } }] },
  })
  const challenges = await db.passwordRecoveryChallenge.deleteMany({
    where: { createdAt: { lt: challengeCutoff } },
  })

  // A message still waiting to be sent is kept, however old.
  const deliveries = await db.notificationDelivery.deleteMany({
    where: { createdAt: { lt: deliveryCutoff }, status: { not: 'pending' } },
  })

  return { sessions: sessions.count, challenges: challenges.count, deliveries: deliveries.count }
}
