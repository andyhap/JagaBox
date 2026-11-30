import type { Prisma, PrismaClient } from '../generated/prisma/client'
import { deviceEventDetail, EVENT_CATALOGUE } from '../lib/event-catalogue'
import type { DeviceEventCode, EventPayload, ServerEventCode } from '../lib/event-catalogue'
import { linkWaitingPhotos, PHOTO_LINK_WINDOW_MS, photoReasonOf } from './evidence'
import type { NotificationService } from './notifications'

// Device events and the server's own events (docs/system-design/device-communication.md,
// section 3.1; ticket JB-004). Each row and the message it causes commit together.

export type DeviceEventInput = {
  eventId: string
  code: DeviceEventCode
  /** Null when the board sent none or its clock was not plausible. */
  occurredAt: Date | null
  payload: EventPayload | null
}

/**
 * Stores the event once per board and `event_id`; a repeat changes nothing. Only a new
 * event with a Telegram category queues a message. Returns whether the event was new.
 */
export async function recordDeviceEvent(
  db: PrismaClient,
  notifications: NotificationService,
  componentId: string,
  { eventId, code, occurredAt, payload }: DeviceEventInput,
  now: Date,
): Promise<boolean> {
  const { severity, category } = EVENT_CATALOGUE[code]
  // An alarm that takes photos waits 60 s for one before camera.upload_failed (JB-005).
  const photoReason = photoReasonOf(code)
  const evidenceDueAt = photoReason ? new Date(now.getTime() + PHOTO_LINK_WINDOW_MS) : null

  return db.$transaction(async (tx) => {
    // ON CONFLICT DO NOTHING: of parallel repeats, only one inserts.
    const { count } = await tx.deviceEvent.createMany({
      data: [
        {
          componentId,
          deviceEventId: eventId,
          code,
          severity,
          payload: payload ?? undefined,
          occurredAt,
          receivedAt: now,
          evidenceDueAt,
        },
      ],
      skipDuplicates: true,
    })
    if (count === 0) return false

    // Photos that arrived before their alarm are linked to it now.
    if (photoReason) {
      const { id } = await tx.deviceEvent.findUniqueOrThrow({
        where: { componentId_deviceEventId: { componentId, deviceEventId: eventId } },
        select: { id: true },
      })
      const linked = await linkWaitingPhotos(tx, { eventId: id, componentId, reason: photoReason, receivedAt: now })
      if (linked > 0) await tx.deviceEvent.update({ where: { id }, data: { evidenceDueAt: null } })
    }

    if (category) {
      await notifications.enqueueEvent(
        { category, detail: deviceEventDetail(code, payload), occurredAt: occurredAt ?? now },
        tx,
      )
    }
    return true
  })
}

/**
 * Stores an event the server raised and queues its message, inside the caller's
 * transaction so both follow the state change that caused them.
 */
export async function recordServerEvent(
  tx: Prisma.TransactionClient,
  notifications: NotificationService,
  { componentId, code, detail, occurredAt, receivedAt }: {
    componentId: string
    code: ServerEventCode
    detail: string
    occurredAt: Date
    receivedAt: Date
  },
): Promise<void> {
  const { severity, category } = EVENT_CATALOGUE[code]
  await tx.deviceEvent.create({ data: { componentId, code, severity, occurredAt, receivedAt } })
  if (category) await notifications.enqueueEvent({ category, detail, occurredAt }, tx)
}
