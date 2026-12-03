import type { AlarmReason, DeviceComponentKind, Prisma } from '../generated/prisma/client'
import type { NotificationCategory } from './notification-catalogue'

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
  // Notification settings have no account to point at, so the target is the acting Master.
  | 'notifications.telegram_saved'
  | 'notifications.test_sent'
  | 'notifications.routing_updated'
  // Device Connection settings: the target is also the acting Master.
  | 'device.registered'
  | 'device.smartsafe_deregistered'
  | 'device.key_created'
  | 'device.key_rotated'
  | 'device.key_revoked'
  | 'device.safe_pin_set'
  // JB-013: back to the firmware PIN; metadata holds only the new version.
  | 'device.safe_pin_reset'
  // Camera & Evidence (JB-018): the target is the acting Master.
  | 'evidence.deleted'

// Closed on purpose: only these keys can reach the database, so a password, token,
// code, or email cannot be added by accident.
export type AuditMetadata = {
  fields?: ('name' | 'email')[]
  revoked_sessions?: number
  temporary_password?: boolean
  // Which settings changed, never their values.
  notification_fields?: ('bot_token' | 'chat_id' | 'enabled')[]
  delivery_status?: 'delivered' | 'failed'
  categories?: NotificationCategory[]
  // The SmartSafe Device ID, such as JB-SAFE-0001, and the board whose key changed.
  // Never the Device Key or its hash.
  device_id?: string
  component?: DeviceComponentKind
  // The Safe PIN config version a save produced. Never the PIN, its salt, or its hash.
  config_version?: number
  // The deleted photo's row id and alarm reason. Never its storage key.
  evidence_id?: string
  reason?: AlarmReason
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
