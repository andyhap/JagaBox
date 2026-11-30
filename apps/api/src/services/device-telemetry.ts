import type { DeviceComponentKind, DoorState, LockState, PrismaClient } from '../generated/prisma/client'
import type { NotificationService } from './notifications'
import { componentName, OFFLINE_AFTER_MS } from './device-registry'

// Heartbeat, telemetry, and the Offline / reconnected transitions
// (docs/system-design/device-communication.md, sections 3 and 5).

// The config version the safe should hold. A constant until the Safe PIN sync (JB-006).
export const CONFIG_VERSION = 0

// After a restart every board looks silent, so the sweep waits one full offline window
// for the boards to reach the API again before judging them.
export const STARTUP_GRACE_MS = OFFLINE_AFTER_MS

const OFFLINE_SECONDS = OFFLINE_AFTER_MS / 1000

export type HeartbeatInput = { firmwareVersion: string; rssiDbm: number }

export type TelemetryInput = {
  occurredAt: Date | null
  temperatureC: number | null
  humidityPct: number | null
  door: DoorState
  lock: LockState
}

type Component = { id: string; kind: DeviceComponentKind }

/**
 * Stores the board's heartbeat and marks it online. Only a board coming back from Offline
 * queues "back online"; one coming from `Belum terhubung` sends nothing.
 */
export async function recordHeartbeat(
  db: PrismaClient,
  notifications: NotificationService,
  component: Component,
  { firmwareVersion, rssiDbm }: HeartbeatInput,
  now: Date,
): Promise<{ config_version: number }> {
  const data = { lastSeenAt: now, firmwareVersion, rssiDbm, connectivity: 'online' as const }

  await db.$transaction(async (tx) => {
    // Conditional on plain columns, so of two parallel heartbeats only one claims the
    // reconnect. A Revoke resets the column to not_connected, so it never matches after one.
    const reconnected = await tx.deviceComponent.updateMany({
      where: { id: component.id, connectivity: 'offline' },
      data,
    })
    if (reconnected.count === 1) {
      await notifications.enqueueEvent(
        {
          category: 'device.connectivity',
          detail: `${componentName(component.kind)} is back online.`,
          occurredAt: now,
        },
        tx,
      )
      return
    }
    // A Revoke that commits after the guard let this request in wins: the board stays not connected.
    await tx.deviceComponent.updateMany({ where: { id: component.id, keys: { some: { revokedAt: null } } }, data })
  })

  return { config_version: CONFIG_VERSION }
}

/** `occurredAt` stays null when the board's clock was not synced; `receivedAt` is always the server's. */
export async function recordTelemetry(
  db: PrismaClient,
  componentId: string,
  { occurredAt, temperatureC, humidityPct, door, lock }: TelemetryInput,
  now: Date,
): Promise<void> {
  await db.telemetryReading.create({
    data: { componentId, occurredAt, receivedAt: now, temperatureC, humidityPct, doorState: door, lockState: lock },
  })
}

export type ConnectivityMonitorOptions = {
  db: PrismaClient
  notifications: NotificationService
  now?: () => number
}

/** Marks silent boards Offline and queues one message per board for each transition. */
export class ConnectivityMonitor {
  private readonly db: PrismaClient
  private readonly notifications: NotificationService
  private readonly now: () => number
  private readonly startedAt: number
  private running = false

  constructor({ db, notifications, now = Date.now }: ConnectivityMonitorOptions) {
    this.db = db
    this.notifications = notifications
    this.now = now
    this.startedAt = now()
  }

  /** Returns how many boards went Offline. A sweep already in progress makes this a no-op. */
  async sweep(): Promise<number> {
    const now = this.now()
    if (this.running || now - this.startedAt < STARTUP_GRACE_MS) return 0
    this.running = true
    try {
      const silent = { connectivity: 'online' as const, lastSeenAt: { lt: new Date(now - OFFLINE_AFTER_MS) } }
      // Only a board with an active key can be Offline; without one it is `Belum terhubung`.
      const candidates = await this.db.deviceComponent.findMany({
        where: { ...silent, keys: { some: { revokedAt: null } } },
        select: { id: true },
      })

      let wentOffline = 0
      for (const { id } of candidates) {
        const claimed = await this.db.$transaction(async (tx) => {
          // The column conditions repeat, so a heartbeat in between or a second API process
          // wins cleanly. A Revoke in between resets connectivity, so it fails this too.
          const result = await tx.deviceComponent.updateMany({
            where: { id, ...silent },
            data: { connectivity: 'offline' },
          })
          if (result.count === 0) return false

          const component = await tx.deviceComponent.findUniqueOrThrow({
            where: { id },
            select: { kind: true, lastSeenAt: true },
          })
          await this.notifications.enqueueEvent(
            {
              category: 'device.connectivity',
              detail: `${componentName(component.kind)} went offline (no heartbeat for ${OFFLINE_SECONDS} s).`,
              // When it became Offline, not when the sweep noticed.
              occurredAt: new Date((component.lastSeenAt?.getTime() ?? now) + OFFLINE_AFTER_MS),
            },
            tx,
          )
          return true
        })
        if (claimed) wentOffline += 1
      }
      return wentOffline
    } finally {
      this.running = false
    }
  }
}
