import type { ClientType, PrismaClient, UserRole } from '../generated/prisma/client'
import { normalizeEmail } from '../lib/accounts'
import { hashPassword, verifyPassword } from '../lib/password'
import { generateSessionToken, hashSessionToken, isSessionToken } from '../lib/session-token'

const DAY_MS = 24 * 60 * 60 * 1000
const SESSION_DAYS = 7
const REMEMBER_ME_SESSION_DAYS = 30
// Informational only, so a busy client does not need a write on every request.
const LAST_ACTIVITY_WRITE_INTERVAL_MS = 5 * 60 * 1000

const SESSION_USER_FIELDS = { id: true, name: true, email: true, role: true, mustChangePassword: true } as const

export type SessionUser = {
  id: string
  name: string
  email: string
  role: UserRole
  mustChangePassword: boolean
}

export type ActiveSession = {
  id: string
  expiresAt: Date
  user: SessionUser
}

export type LoginInput = {
  email: string
  password: string
  rememberMe: boolean
  clientType: ClientType
}

// Verified against when the account does not exist, so response time does not
// reveal which emails are registered.
let decoyHash: Promise<string> | undefined
const getDecoyHash = () => (decoyHash ??= hashPassword(generateSessionToken()))

/** Creates a session, or returns undefined for any failure so callers cannot tell the causes apart. */
export async function login(
  db: PrismaClient,
  { email, password, rememberMe, clientType }: LoginInput,
  now = new Date(),
): Promise<{ token: string; session: ActiveSession } | undefined> {
  const user = await db.user.findFirst({
    where: { email: normalizeEmail(email), isActive: true, deletedAt: null },
    select: { ...SESSION_USER_FIELDS, passwordHash: true, tempPasswordExpiresAt: true },
  })

  const passwordMatches = await verifyPassword(password, user?.passwordHash ?? (await getDecoyHash()))
  if (!user || !passwordMatches) return undefined

  const { tempPasswordExpiresAt } = user
  if (user.mustChangePassword && !(tempPasswordExpiresAt && tempPasswordExpiresAt > now)) return undefined

  const token = generateSessionToken()
  const days = rememberMe ? REMEMBER_ME_SESSION_DAYS : SESSION_DAYS
  const { id, expiresAt } = await db.session.create({
    data: {
      userId: user.id,
      tokenHash: hashSessionToken(token),
      clientType,
      expiresAt: new Date(now.getTime() + days * DAY_MS),
    },
    select: { id: true, expiresAt: true },
  })

  const sessionUser: SessionUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  }
  return { token, session: { id, expiresAt, user: sessionUser } }
}

export async function findActiveSession(
  db: PrismaClient,
  token: unknown,
  now = new Date(),
): Promise<ActiveSession | undefined> {
  if (!isSessionToken(token)) return undefined

  const session = await db.session.findFirst({
    where: {
      tokenHash: hashSessionToken(token),
      revokedAt: null,
      expiresAt: { gt: now },
      user: { isActive: true, deletedAt: null },
    },
    select: { id: true, expiresAt: true, lastActivityAt: true, user: { select: SESSION_USER_FIELDS } },
  })
  if (!session) return undefined

  if (now.getTime() - session.lastActivityAt.getTime() >= LAST_ACTIVITY_WRITE_INTERVAL_MS) {
    await db.session.update({ where: { id: session.id }, data: { lastActivityAt: now } })
  }

  const { id, expiresAt, user } = session
  return { id, expiresAt, user }
}

export async function revokeSession(db: PrismaClient, sessionId: string, now = new Date()): Promise<void> {
  await db.session.updateMany({ where: { id: sessionId, revokedAt: null }, data: { revokedAt: now } })
}
