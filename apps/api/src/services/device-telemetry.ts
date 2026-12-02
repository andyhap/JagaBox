import type { DoorState, LockState, Prisma, PrismaClient } from '../generated/prisma/client'
import {
  connectivityDetail,
  HUMIDITY_DURATION_MS,
  HUMIDITY_LIMIT_PCT,
  HUMIDITY_REARM_PCT,
  humidityDetail,
  TEMPERATURE_LIMIT_C,
  TEMPERATURE_READINGS,
  TEMPERATURE_REARM_C,
  temperatureDetail,
} from '../lib/event-catalogue'
import type { NotificationService } from './notifications'
import { recordServerEvent } from './device-events'
import { componentName, OFFLINE_AFTER_MS } from './device-registry'
import type { AuthenticatedDevice } from './device-registry'

// Heartbeat, telemetry, and the Offline / reconnected transitions
// (docs/system-design/device-communication.md, sections 3 and 5).

// After a restart every board looks silent, so the sweep waits one full offline window
// for the boards to reach the API again before judging them.
export const STARTUP_GRACE_MS = OFFLINE_AFTER_MS

const OFFLINE_SECONDS = OFFLINE_AFTER_MS / 1000

// A longer gap between two valid readings breaks a temperature or humidity run, so a board
// that was off, or sent only null readings for a while, starts again.
export const MAX_READING_GAP_MS = 3 * 60 * 1000

export type HeartbeatInput = {
  firmwareVersion: string
  rssiDbm: number
  /** The Safe PIN config version the board holds; stored for the ESP32 Controller only. */
  appliedConfigVersion?: number
}

export type TelemetryInput = {
  occurredAt: Date | null
  temperatureC: number | null
  humidityPct: number | null
  door: DoorState
  lock: LockState
}

/**
 * Stores the board's heartbeat and marks it online. Only a board coming back from Offline
 * records a `device.online` event and queues "back online"; one coming from
 * `Belum terhubung` records and sends nothing. Answers with the Safe PIN config version the
 * ESP32 Controller should hold (0 while no PIN was saved); the camera holds none, so always 0.
 */
export async function recordHeartbeat(
  db: PrismaClient,
  notifications: NotificationService,
  { component, safe }: AuthenticatedDevice,
  { firmwareVersion, rssiDbm, appliedConfigVersion }: HeartbeatInput,
  now: Date,
): Promise<{ config_version: number }> {
  const data = { lastSeenAt: now, firmwareVersion, rssiDbm, connectivity: 'online' as const }
  const isController = component.kind === 'esp32'

  return db.$transaction(async (tx) => {
    // Conditional on plain columns, so of two parallel heartbeats only one claims the
    // reconnect. A Revoke resets the column to not_connected, so it never matches after one.
    const reconnected = await tx.deviceComponent.updateMany({
      where: { id: component.id, connectivity: 'offline' },
      data,
    })
    let stored = reconnected.count === 1
    if (stored) {
      await recordServerEvent(tx, notifications, {
        componentId: component.id,
        code: 'device.online',
        detail: connectivityDetail(componentName(component.kind), 'online', OFFLINE_SECONDS),
        occurredAt: now,
        receivedAt: now,
      })
    } else {
      // A Revoke that commits after the guard let this request in wins: the board stays not connected.
      const updated = await tx.deviceComponent.updateMany({
        where: { id: component.id, keys: { some: { revokedAt: null } } },
        data,
      })
      stored = updated.count === 1
    }

    // configAppliedAt changes only with the value, so it says when the safe applied that version.
    if (stored && isController && appliedConfigVersion !== undefined) {
      await tx.deviceComponent.updateMany({
        where: {
          id: component.id,
          OR: [{ appliedConfigVersion: null }, { appliedConfigVersion: { not: appliedConfigVersion } }],
        },
        data: { appliedConfigVersion, configAppliedAt: now },
      })
    }

    if (!isController) return { config_version: 0 }
    const pin = await tx.safePin.findUnique({ where: { smartSafeId: safe.id }, select: { configVersion: true } })
    return { config_version: pin?.configVersion ?? 0 }
  })
}

/**
 * `occurredAt` stays null when the board's clock was not synced; `receivedAt` is always the
 * server's. The reading and any temperature or humidity alert it completes commit together.
 */
export async function recordTelemetry(
  db: PrismaClient,
  notifications: NotificationService,
  componentId: string,
  { occurredAt, temperatureC, humidityPct, door, lock }: TelemetryInput,
  now: Date,
): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.telemetryReading.create({
      data: { componentId, occurredAt, receivedAt: now, temperatureC, humidityPct, doorState: door, lockState: lock },
    })
    await checkEnvironment(tx, notifications, componentId, { temperatureC, humidityPct }, now)
  })
}

type Reading = { receivedAt: Date; value: number | null }

/**
 * The newest readings, newest first, that are all strictly above the limit with no gap
 * longer than MAX_READING_GAP_MS between them. Expects only non-null readings, newest first.
 */
function latestRun(readings: Reading[], limit: number): Reading[] {
  const run: Reading[] = []
  for (const reading of readings) {
    const previous = run.at(-1)
    if (reading.value === null || reading.value <= limit) break
    if (previous && previous.receivedAt.getTime() - reading.receivedAt.getTime() > MAX_READING_GAP_MS) break
    run.push(reading)
  }
  return run
}

/**
 * The server-side environment checks (device-communication.md, section 9). Each limit
 * notifies once per crossing: `<reading>_alerted_at` is claimed when it fires, with a
 * conditional update so parallel readings fire once, and cleared by a reading below the
 * re-arm value. Runs follow the server clock (`received_at`) and skip null readings.
 */
async function checkEnvironment(
  tx: Prisma.TransactionClient,
  notifications: NotificationService,
  componentId: string,
  { temperatureC, humidityPct }: { temperatureC: number | null; humidityPct: number | null },
  now: Date,
): Promise<void> {
  if (temperatureC === null && humidityPct === null) return
  const state = await tx.deviceComponent.findUniqueOrThrow({
    where: { id: componentId },
    select: { temperatureAlertedAt: true, humidityAlertedAt: true },
  })

  if (temperatureC !== null) {
    if (state.temperatureAlertedAt && temperatureC < TEMPERATURE_REARM_C) {
      await tx.deviceComponent.updateMany({ where: { id: componentId }, data: { temperatureAlertedAt: null } })
    } else if (!state.temperatureAlertedAt && temperatureC > TEMPERATURE_LIMIT_C) {
      const rows = await tx.telemetryReading.findMany({
        where: { componentId, temperatureC: { not: null } },
        orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
        take: TEMPERATURE_READINGS,
        select: { receivedAt: true, temperatureC: true },
      })
      const run = latestRun(
        rows.map(({ receivedAt, temperatureC: value }) => ({ receivedAt, value })),
        TEMPERATURE_LIMIT_C,
      )
      if (run.length === TEMPERATURE_READINGS) {
        const claimed = await tx.deviceComponent.updateMany({
          where: { id: componentId, temperatureAlertedAt: null },
          data: { temperatureAlertedAt: now },
        })
        if (claimed.count === 1) {
          await recordServerEvent(tx, notifications, {
            componentId,
            code: 'environment.temperature_high',
            detail: temperatureDetail(temperatureC),
            occurredAt: now,
            receivedAt: now,
          })
        }
      }
    }
  }

  if (humidityPct !== null) {
    if (state.humidityAlertedAt && humidityPct < HUMIDITY_REARM_PCT) {
      await tx.deviceComponent.updateMany({ where: { id: componentId }, data: { humidityAlertedAt: null } })
    } else if (!state.humidityAlertedAt && humidityPct > HUMIDITY_LIMIT_PCT) {
      // A run lasting the full hour has a reading at most one gap before the hour began.
      const rows = await tx.telemetryReading.findMany({
        where: {
          componentId,
          humidityPct: { not: null },
          receivedAt: { gte: new Date(now.getTime() - HUMIDITY_DURATION_MS - MAX_READING_GAP_MS) },
        },
        orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
        select: { receivedAt: true, humidityPct: true },
      })
      const run = latestRun(
        rows.map(({ receivedAt, humidityPct: value }) => ({ receivedAt, value })),
        HUMIDITY_LIMIT_PCT,
      )
      const newest = run[0]
      const oldest = run.at(-1)
      if (newest && oldest && newest.receivedAt.getTime() - oldest.receivedAt.getTime() >= HUMIDITY_DURATION_MS) {
        const claimed = await tx.deviceComponent.updateMany({
          where: { id: componentId, humidityAlertedAt: null },
          data: { humidityAlertedAt: now },
        })
        if (claimed.count === 1) {
          await recordServerEvent(tx, notifications, {
            componentId,
            code: 'environment.humidity_high',
            detail: humidityDetail(humidityPct),
            occurredAt: now,
            receivedAt: now,
          })
        }
      }
    }
  }
}

export type ConnectivityMonitorOptions = {
  db: PrismaClient
  notifications: NotificationService
  now?: () => number
}

/** Marks silent boards Offline; each transition records one event and queues one message. */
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
          await recordServerEvent(tx, this.notifications, {
            componentId: id,
            code: 'device.offline',
            detail: connectivityDetail(componentName(component.kind), 'offline', OFFLINE_SECONDS),
            // When it became Offline, not when the sweep noticed.
            occurredAt: new Date((component.lastSeenAt?.getTime() ?? now) + OFFLINE_AFTER_MS),
            receivedAt: new Date(now),
          })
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
