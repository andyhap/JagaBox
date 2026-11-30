import { createHash, randomUUID } from 'node:crypto'
import type { AlarmReason, Prisma, PrismaClient } from '../generated/prisma/client'
import type { EvidenceStore } from '../lib/evidence-store'
import { uploadFailedDetail } from '../lib/event-catalogue'
import type { DeviceEventCode } from '../lib/event-catalogue'
import type { NotificationCategory } from '../lib/notification-catalogue'
import { recordServerEvent } from './device-events'
import type { NotificationService } from './notifications'

// Alarm photos from the ESP32-CAM (docs/system-design/device-communication.md, section 6;
// ticket JB-005, decided by the project owner on 30 Nov 2026). A photo is linked to the
// latest alarm of the same reason from the same safe within 60 s, whichever arrives first.

export const PHOTO_LINK_WINDOW_MS = 60 * 1000
export const MAX_PHOTOS_PER_ALARM = 3

/** The alarm event each photo reason belongs to. */
export const REASON_EVENT_CODE: Record<AlarmReason, DeviceEventCode> = {
  door_forced: 'alarm.door_forced',
  shock: 'alarm.shock',
  access_failed: 'alarm.access_failed',
}

/** The Telegram category a photo is sent under: the category of its alarm. */
export const REASON_CATEGORY: Record<AlarmReason, NotificationCategory> = {
  door_forced: 'alarm.door_forced',
  shock: 'motion.unexpected',
  access_failed: 'access.denied',
}

const EVENT_CODE_REASON = new Map<string, AlarmReason>(
  Object.entries(REASON_EVENT_CODE).map(([reason, code]) => [code, reason as AlarmReason]),
)

/** The photo reason of an alarm code that takes photos, or undefined. */
export function photoReasonOf(code: string): AlarmReason | undefined {
  return EVENT_CODE_REASON.get(code)
}

export type EvidenceInput = {
  componentId: string
  safeId: string
  reason: AlarmReason
  captureId: string
  sequence: number
  /** Null when the camera sent none or its clock was not plausible. */
  capturedAt: Date | null
  bytes: Uint8Array
  width: number
  height: number
}

/**
 * Stores the file and its row, links it to its alarm, and queues it for Telegram. A repeat
 * (same board, capture_id, and sequence) changes nothing. Returns whether the photo was new.
 */
export async function recordEvidence(
  db: PrismaClient,
  notifications: NotificationService,
  store: EvidenceStore,
  { componentId, safeId, reason, captureId, sequence, capturedAt, bytes, width, height }: EvidenceInput,
  now: Date,
): Promise<boolean> {
  const id = randomUUID()
  const storageKey = store.keyFor(id, now)
  const sha256 = createHash('sha256').update(bytes).digest('hex')

  // The file is in place before the row commits, and removed again if the row does not.
  return store.put(storageKey, bytes, () =>
    db.$transaction(async (tx) => {
      // ON CONFLICT DO NOTHING: of parallel repeats, only one inserts.
      const { count } = await tx.evidencePhoto.createMany({
        data: [
          {
            id,
            componentId,
            reason,
            captureId,
            sequence,
            storageKey,
            byteSize: bytes.byteLength,
            sha256,
            width,
            height,
            capturedAt,
            receivedAt: now,
          },
        ],
        skipDuplicates: true,
      })
      if (count === 0) return false

      const eventId = await alarmWithRoom(tx, safeId, reason, now)
      if (eventId) {
        await tx.evidencePhoto.update({ where: { id }, data: { eventId } })
        await tx.deviceEvent.update({ where: { id: eventId }, data: { evidenceDueAt: null } })
      }

      // Sent even without an alarm to link to: the photo is the evidence.
      await notifications.enqueueEvent(
        { category: REASON_CATEGORY[reason], occurredAt: capturedAt ?? now, evidenceId: id },
        tx,
      )
      return true
    }),
  )
}

/**
 * The latest alarm of the reason's code from the safe, received in the 60 s before `now`,
 * that has fewer than 3 photos. The candidates are locked first, so parallel uploads count
 * each other's committed photos and an alarm never gets more than 3.
 */
async function alarmWithRoom(
  tx: Prisma.TransactionClient,
  safeId: string,
  reason: AlarmReason,
  now: Date,
): Promise<string | null> {
  const since = new Date(now.getTime() - PHOTO_LINK_WINDOW_MS)
  const candidates = await tx.$queryRaw<{ id: string }[]>`
    SELECT e.id FROM device_events e
    JOIN device_components c ON c.id = e.component_id
    WHERE c.smart_safe_id = ${safeId}::uuid
      AND e.code = ${REASON_EVENT_CODE[reason]}
      AND e.received_at >= ${since} AND e.received_at <= ${now}
    ORDER BY e.received_at DESC, e.id DESC
    FOR UPDATE OF e`
  for (const { id } of candidates) {
    if ((await tx.evidencePhoto.count({ where: { eventId: id } })) < MAX_PHOTOS_PER_ALARM) return id
  }
  return null
}

/**
 * Links the unlinked photos of the alarm's reason from the 60 s before the alarm, at most 3,
 * newest first. Used when the alarm arrives after its photos. `until` widens the window past
 * the alarm (the sweep uses it for a photo stored in parallel with the alarm). Returns how
 * many were linked.
 */
export async function linkWaitingPhotos(
  tx: Prisma.TransactionClient,
  {
    eventId,
    componentId,
    reason,
    receivedAt,
    until = receivedAt,
  }: { eventId: string; componentId: string; reason: AlarmReason; receivedAt: Date; until?: Date },
): Promise<number> {
  const room = MAX_PHOTOS_PER_ALARM - (await tx.evidencePhoto.count({ where: { eventId } }))
  if (room <= 0) return 0
  const { smartSafeId } = await tx.deviceComponent.findUniqueOrThrow({
    where: { id: componentId },
    select: { smartSafeId: true },
  })
  const waiting = await tx.evidencePhoto.findMany({
    where: {
      eventId: null,
      reason,
      component: { smartSafeId },
      receivedAt: { gte: new Date(receivedAt.getTime() - PHOTO_LINK_WINDOW_MS), lte: until },
    },
    orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
    take: room,
    select: { id: true },
  })
  if (waiting.length === 0) return 0
  // eventId null repeats, so a photo another alarm linked in the meantime is left alone.
  const { count } = await tx.evidencePhoto.updateMany({
    where: { id: { in: waiting.map(({ id }) => id) }, eventId: null },
    data: { eventId },
  })
  return count
}

export type EvidenceMonitorOptions = {
  db: PrismaClient
  notifications: NotificationService
  now?: () => number
}

const MAX_PER_SWEEP = 50

/**
 * Raises `camera.upload_failed` for photo alarms that got no photo within 60 s
 * (`device_events.evidence_due_at`). Only when the ESP32-CAM has an active key: without one,
 * no photo is expected.
 */
export class EvidenceMonitor {
  private readonly db: PrismaClient
  private readonly notifications: NotificationService
  private readonly now: () => number
  private running = false

  constructor({ db, notifications, now = Date.now }: EvidenceMonitorOptions) {
    this.db = db
    this.notifications = notifications
    this.now = now
  }

  /** Returns how many upload failures were raised. A sweep already in progress makes this a no-op. */
  async sweep(): Promise<number> {
    if (this.running) return 0
    this.running = true
    try {
      const now = new Date(this.now())
      const due = await this.db.deviceEvent.findMany({
        where: { evidenceDueAt: { lte: now } },
        orderBy: { evidenceDueAt: 'asc' },
        take: MAX_PER_SWEEP,
        select: { id: true, componentId: true, code: true, receivedAt: true, evidenceDueAt: true },
      })

      let raised = 0
      for (const event of due) {
        const failed = await this.db.$transaction(async (tx) => {
          // Claimed by clearing the column, so a second API process or a late photo wins cleanly.
          const claimed = await tx.deviceEvent.updateMany({
            where: { id: event.id, evidenceDueAt: event.evidenceDueAt },
            data: { evidenceDueAt: null },
          })
          if (claimed.count === 0) return false

          // A photo that committed while this alarm was being stored did not see it; link it now.
          const reason = photoReasonOf(event.code)
          if (reason) {
            const linked = await linkWaitingPhotos(tx, {
              eventId: event.id,
              componentId: event.componentId,
              reason,
              receivedAt: event.receivedAt,
              until: event.evidenceDueAt ?? now,
            })
            if (linked > 0) return false
          }

          const { smartSafeId } = await tx.deviceComponent.findUniqueOrThrow({
            where: { id: event.componentId },
            select: { smartSafeId: true },
          })
          const camera = await tx.deviceComponent.findFirst({
            where: { smartSafeId, kind: 'esp32_cam', keys: { some: { revokedAt: null } } },
            select: { id: true },
          })
          if (!camera) return false

          await recordServerEvent(tx, this.notifications, {
            componentId: camera.id,
            code: 'camera.upload_failed',
            detail: uploadFailedDetail(PHOTO_LINK_WINDOW_MS / 1000),
            // When the photo was due, not when the sweep noticed.
            occurredAt: event.evidenceDueAt ?? now,
            receivedAt: now,
          })
          return true
        })
        if (failed) raised += 1
      }
      return raised
    } finally {
      this.running = false
    }
  }
}
