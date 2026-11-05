import { Prisma } from '../generated/prisma/client'
import type { PrismaClient } from '../generated/prisma/client'
import { emailError, nameError, normalizeEmail, normalizeName } from '../lib/accounts'
import { recordAudit } from '../lib/audit'
import { hashPassword, passwordError } from '../lib/password'

export type MasterInput = {
  name: string
  email: string
  password: string
}

export class MasterBootstrapError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MasterBootstrapError'
  }
}

const MASTER_EXISTS = 'A Master account already exists. No account was created.'

export async function createMaster(db: PrismaClient, { name, email, password }: MasterInput): Promise<void> {
  const problem = nameError(name) ?? emailError(email)
  if (problem) throw new MasterBootstrapError(problem)

  const weakPassword = passwordError(password)
  if (weakPassword) throw new MasterBootstrapError(`Password: ${weakPassword}`)

  const existing = await db.user.findFirst({ where: { role: 'master', deletedAt: null }, select: { id: true } })
  if (existing) throw new MasterBootstrapError(MASTER_EXISTS)

  const passwordHash = await hashPassword(password)
  try {
    await db.$transaction(async (tx) => {
      const master = await tx.user.create({
        data: { name: normalizeName(name), email: normalizeEmail(email), passwordHash, role: 'master' },
        select: { id: true },
      })
      // Run from the server's command line, so there is no signed-in actor.
      await recordAudit(tx, { action: 'master.created', actorUserId: null, targetUserId: master.id })
    })
  } catch (error) {
    // The partial unique index settles two commands running at the same time.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new MasterBootstrapError(MASTER_EXISTS)
    }
    throw error
  }
}
