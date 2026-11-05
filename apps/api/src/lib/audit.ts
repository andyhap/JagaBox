import type { Prisma } from '../generated/prisma/client'

// Account audit trail (docs/system-design/database.md, section 2.1.2). Each entry is
// written in the same transaction as the change it records, so a change is never
// saved without its entry. Nothing reads these rows through the API yet.

export type AuditAction =
  | 'master.created'
  | 'member.created'
  | 'member.deactivated'
  | 'profile.updated'
  | 'password.changed'
  | 'password.reset'

// Closed on purpose: only these keys can reach the database, so a password, token,
// code, or email cannot be added by accident.
export type AuditMetadata = {
  fields?: ('name' | 'email')[]
  revoked_sessions?: number
  temporary_password?: boolean
}

export type AuditEntry = {
  action: AuditAction
  targetUserId: string
  // Null when no signed-in user acted: the create-master command or a password reset.
  actorUserId: string | null
  metadata?: AuditMetadata
}

export function recordAudit(tx: Prisma.TransactionClient, { action, targetUserId, actorUserId, metadata }: AuditEntry) {
  return tx.accountAuditLog.create({
    data: { action, targetUserId, actorUserId, ...(metadata && { metadata }) },
    select: { id: true },
  })
}
