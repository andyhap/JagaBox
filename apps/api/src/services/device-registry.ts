import { Prisma } from '../generated/prisma/client'
import type { DeviceComponentKind, DeviceConnectivity, PrismaClient } from '../generated/prisma/client'
import { recordAudit } from '../lib/audit'
import { ApiError, validationError } from '../lib/errors'
import { generateDeviceToken, hashDeviceToken, isDeviceToken } from '../lib/device-token'
import { verifyPassword } from '../lib/password'
import { pinInSync, safePinStatus } from '../lib/safe-pin'
import type { SafePinStatus } from '../lib/safe-pin'

// The SmartSafe, its two boards, and their Device Keys (docs/system-design/device-communication.md,
// section 4.3, and database.md, section 2.3).

export const COMPONENT_KINDS = ['esp32', 'esp32_cam'] as const satisfies readonly DeviceComponentKind[]

const COMPONENT_NAMES: Record<DeviceComponentKind, string> = {
  esp32: 'ESP32 Controller',
  esp32_cam: 'ESP32-CAM',
}

// A board is Offline after 90 s without a heartbeat (device-communication.md, section 5).
// Shared by the status read and the offline sweep, so both agree on the moment.
export const OFFLINE_AFTER_MS = 90 * 1000

export function componentName(kind: DeviceComponentKind): string {
  return COMPONENT_NAMES[kind]
}

export function formatDeviceId(number: number): string {
  return `JB-SAFE-${String(number).padStart(4, '0')}`
}

export type ComponentStatus = 'online' | 'offline' | 'not_connected'

/**
 * `Belum terhubung` until the board has an active key and has sent a heartbeat with it.
 * Revoke resets `connectivity` to not_connected, so the next key starts from there.
 */
export function componentStatus(
  hasActiveKey: boolean,
  connectivity: DeviceConnectivity,
  lastSeenAt: Date | null,
  now: Date,
): ComponentStatus {
  if (!hasActiveKey || connectivity === 'not_connected' || !lastSeenAt) return 'not_connected'
  return now.getTime() - lastSeenAt.getTime() <= OFFLINE_AFTER_MS ? 'online' : 'offline'
}

export type AuthenticatedDevice = {
  component: { id: string; kind: DeviceComponentKind }
  safe: { id: string; number: number }
}

/** The board that owns an active key, or undefined for any malformed, unknown, or revoked token. */
export async function findDeviceByToken(db: PrismaClient, token: unknown): Promise<AuthenticatedDevice | undefined> {
  if (!isDeviceToken(token)) return undefined

  const key = await db.deviceKey.findFirst({
    // Deregistering revokes every key; the safe check is a second guard (JB-014).
    where: { tokenHash: hashDeviceToken(token), revokedAt: null, component: { smartSafe: { deregisteredAt: null } } },
    select: {
      component: { select: { id: true, kind: true, smartSafe: { select: { id: true, number: true } } } },
    },
  })
  if (!key) return undefined

  const { id, kind, smartSafe } = key.component
  return { component: { id, kind }, safe: smartSafe }
}

/** The registered SmartSafe; deregistered rows stay as history (JB-014). */
export const ACTIVE_SAFE = { deregisteredAt: null } as const

const SAFE_FIELDS = {
  id: true,
  number: true,
  name: true,
  createdAt: true,
  components: {
    select: {
      kind: true,
      lastSeenAt: true,
      connectivity: true,
      firmwareVersion: true,
      rssiDbm: true,
      appliedConfigVersion: true,
      configAppliedAt: true,
      keys: { where: { revokedAt: null }, select: { createdAt: true } },
    },
  },
  safePin: { select: { configVersion: true, setAt: true, mode: true } },
} as const

type SafeRecord = Prisma.SmartSafeGetPayload<{ select: typeof SAFE_FIELDS }>

const TELEMETRY_FIELDS = { receivedAt: true, occurredAt: true, temperatureC: true, humidityPct: true } as const

type TelemetryRecord = Prisma.TelemetryReadingGetPayload<{ select: typeof TELEMETRY_FIELDS }>

/**
 * Raw facts for the Device Diagnostics checks (device-communication.md, section 4.3), from
 * the latest telemetry. No sensor values: the page shows OK, Warning, or No data. The
 * booleans are null while no telemetry has arrived.
 */
export type DeviceDiagnostics = {
  last_telemetry_at: string | null
  /** The SHT31 gave both temperature and humidity in the latest reading. */
  sensors_reporting: boolean | null
  /** The latest reading carried the device's own NTP time. */
  device_clock_synced: boolean | null
  /** When the newest alarm photo arrived (JB-005). */
  last_photo_at: string | null
  /** When the newest `camera.upload_failed` was raised. */
  last_photo_failed_at: string | null
  /** The ESP32 Controller applied the latest Safe PIN version; null while no PIN was saved (JB-006). */
  pin_in_sync: boolean | null
}

/** The evidence facts behind the "Last photo upload" check. */
type PhotoFacts = { lastPhotoAt: Date | null; lastPhotoFailedAt: Date | null }

const NO_PHOTO_FACTS: PhotoFacts = { lastPhotoAt: null, lastPhotoFailedAt: null }

export type DeviceConnection = {
  smart_safe: null | {
    device_id: string
    name: string
    registration_status: 'active' | 'inactive'
    registered_at: string
    last_sync_at: string | null
  }
  components: {
    kind: DeviceComponentKind
    status: ComponentStatus
    last_seen_at: string | null
    firmware_version: string | null
    rssi_dbm: number | null
  }[]
  diagnostics: DeviceDiagnostics
  // Master only: a Member's response leaves the key out entirely.
  provisioning?: { kind: DeviceComponentKind; key_configured: boolean; key_created_at: string | null }[]
  // Master only, like the Safe PIN section (JB-006).
  safe_pin?: SafePinStatus
}

function toDiagnostics(
  latest: TelemetryRecord | null,
  { lastPhotoAt, lastPhotoFailedAt }: PhotoFacts,
  pinSynced: boolean | null,
): DeviceDiagnostics {
  // Facts that do not come from telemetry.
  const others = {
    last_photo_at: lastPhotoAt?.toISOString() ?? null,
    last_photo_failed_at: lastPhotoFailedAt?.toISOString() ?? null,
    pin_in_sync: pinSynced,
  }
  if (!latest) return { last_telemetry_at: null, sensors_reporting: null, device_clock_synced: null, ...others }
  return {
    last_telemetry_at: latest.receivedAt.toISOString(),
    sensors_reporting: latest.temperatureC !== null && latest.humidityPct !== null,
    device_clock_synced: latest.occurredAt !== null,
    ...others,
  }
}

function toConnection(
  safe: SafeRecord | null,
  latestTelemetry: TelemetryRecord | null,
  photoFacts: PhotoFacts,
  includeProvisioning: boolean,
  now: Date,
): DeviceConnection {
  if (!safe) {
    return {
      smart_safe: null,
      components: [],
      diagnostics: toDiagnostics(latestTelemetry, photoFacts, null),
      ...(includeProvisioning && { provisioning: [], safe_pin: safePinStatus(null, null) }),
    }
  }

  const components = COMPONENT_KINDS.flatMap((kind) => safe.components.filter((component) => component.kind === kind))
  const activeKeyOf = (component: SafeRecord['components'][number]) => component.keys[0]
  // The safe PIN is applied by the ESP32 Controller only.
  const controller = components.find((component) => component.kind === 'esp32')
  const diagnostics = toDiagnostics(latestTelemetry, photoFacts, pinInSync(safe.safePin, controller))

  // Last Sync follows the ESP32 Controller, the main board (device-communication.md, section 4.3).
  const lastSeen = controller?.lastSeenAt

  return {
    smart_safe: {
      device_id: formatDeviceId(safe.number),
      name: safe.name,
      // Registration, not connection: Active while the ESP32 Controller has a key.
      registration_status: components.some((component) => component.kind === 'esp32' && activeKeyOf(component))
        ? 'active'
        : 'inactive',
      registered_at: safe.createdAt.toISOString(),
      last_sync_at: lastSeen?.toISOString() ?? null,
    },
    components: components.map((component) => ({
      kind: component.kind,
      status: componentStatus(activeKeyOf(component) !== undefined, component.connectivity, component.lastSeenAt, now),
      last_seen_at: component.lastSeenAt?.toISOString() ?? null,
      firmware_version: component.firmwareVersion,
      rssi_dbm: component.rssiDbm,
    })),
    diagnostics,
    ...(includeProvisioning && {
      provisioning: components.map((component) => ({
        kind: component.kind,
        key_configured: activeKeyOf(component) !== undefined,
        key_created_at: activeKeyOf(component)?.createdAt.toISOString() ?? null,
      })),
      safe_pin: safePinStatus(safe.safePin, controller),
    }),
  }
}

export async function getDeviceConnection(
  db: PrismaClient,
  { includeProvisioning, now = new Date() }: { includeProvisioning: boolean; now?: Date },
): Promise<DeviceConnection> {
  const safe = await db.smartSafe.findFirst({ where: ACTIVE_SAFE, select: SAFE_FIELDS })
  if (!safe) return toConnection(null, null, NO_PHOTO_FACTS, includeProvisioning, now)

  // Diagnostics describe the registered SmartSafe only, not a deregistered one's history.
  const ofSafe = { component: { smartSafeId: safe.id } }
  const [latestTelemetry, lastPhoto, lastPhotoFailure] = await Promise.all([
    db.telemetryReading.findFirst({
      where: ofSafe,
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      select: TELEMETRY_FIELDS,
    }),
    db.evidencePhoto.findFirst({
      where: ofSafe,
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      select: { receivedAt: true },
    }),
    db.deviceEvent.findFirst({
      where: { ...ofSafe, code: 'camera.upload_failed' },
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      select: { receivedAt: true },
    }),
  ])
  return toConnection(
    safe,
    latestTelemetry,
    { lastPhotoAt: lastPhoto?.receivedAt ?? null, lastPhotoFailedAt: lastPhotoFailure?.receivedAt ?? null },
    includeProvisioning,
    now,
  )
}

const alreadyRegistered = () => new ApiError(409, 'already_registered', 'The SmartSafe is already registered.')

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'

/**
 * Creates the one SmartSafe with both board rows. The Device ID comes from the sequence, so a
 * SmartSafe registered after a deregister gets the next number, never a reused one (JB-014).
 */
export async function registerSmartSafe(db: PrismaClient, masterId: string, now = new Date()): Promise<DeviceConnection> {
  try {
    const safe = await db.$transaction(async (tx) => {
      if (await tx.smartSafe.findFirst({ where: ACTIVE_SAFE, select: { id: true } })) throw alreadyRegistered()
      const created = await tx.smartSafe.create({
        data: { name: 'SmartSafe', components: { create: COMPONENT_KINDS.map((kind) => ({ kind })) } },
        select: SAFE_FIELDS,
      })
      await recordAudit(tx, {
        action: 'device.registered',
        actorUserId: masterId,
        targetUserId: masterId,
        metadata: { device_id: formatDeviceId(created.number) },
      })
      return created
    })
    return toConnection(safe, null, NO_PHOTO_FACTS, true, now)
  } catch (error) {
    // A parallel Register hit the one-active-row index first.
    if (isUniqueViolation(error)) throw alreadyRegistered()
    throw error
  }
}

/** Throws the same field error as a password change, so the page can show it under the input. */
export async function confirmPassword(db: PrismaClient, userId: string, password: string): Promise<void> {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } })
  if (!(await verifyPassword(password, user.passwordHash))) {
    throw validationError({ current_password: 'The current password is incorrect.' })
  }
}

export type IssuedKey = { key: { kind: DeviceComponentKind; device_key: string; created_at: string } }

export const notRegistered = () => new ApiError(409, 'not_registered', 'Register the SmartSafe first.')
const keyExists = () =>
  new ApiError(409, 'key_exists', 'This board already has a Device Key. Rotate or revoke it instead.')
const noActiveKey = () => new ApiError(409, 'no_active_key', 'This board has no active Device Key.')

async function componentIdOf(tx: Prisma.TransactionClient, kind: DeviceComponentKind): Promise<string> {
  const component = await tx.deviceComponent.findFirst({ where: { kind, smartSafe: ACTIVE_SAFE }, select: { id: true } })
  if (!component) throw notRegistered()
  return component.id
}

async function issueKey(tx: Prisma.TransactionClient, componentId: string, kind: DeviceComponentKind, now: Date) {
  const deviceKey = generateDeviceToken()
  const { createdAt } = await tx.deviceKey.create({
    data: { componentId, tokenHash: hashDeviceToken(deviceKey), createdAt: now },
    select: { createdAt: true },
  })
  return { key: { kind, device_key: deviceKey, created_at: createdAt.toISOString() } }
}

/** The raw key is returned once here; only its hash is stored. */
export async function createDeviceKey(
  db: PrismaClient,
  masterId: string,
  kind: DeviceComponentKind,
  now = new Date(),
): Promise<IssuedKey> {
  try {
    return await db.$transaction(async (tx) => {
      const componentId = await componentIdOf(tx, kind)
      if (await tx.deviceKey.findFirst({ where: { componentId, revokedAt: null }, select: { id: true } })) {
        throw keyExists()
      }
      const issued = await issueKey(tx, componentId, kind, now)
      await recordAudit(tx, {
        action: 'device.key_created',
        actorUserId: masterId,
        targetUserId: masterId,
        metadata: { component: kind },
      })
      return issued
    })
  } catch (error) {
    // A parallel Create hit the one-active-key index first.
    if (isUniqueViolation(error)) throw keyExists()
    throw error
  }
}

/** Revokes the active key and issues a new one together, so the board is never left with two. */
export async function rotateDeviceKey(
  db: PrismaClient,
  masterId: string,
  kind: DeviceComponentKind,
  now = new Date(),
): Promise<IssuedKey> {
  try {
    return await db.$transaction(async (tx) => {
      const componentId = await componentIdOf(tx, kind)
      const revoked = await tx.deviceKey.updateMany({
        where: { componentId, revokedAt: null },
        data: { revokedAt: now },
      })
      if (revoked.count === 0) throw noActiveKey()
      const issued = await issueKey(tx, componentId, kind, now)
      await recordAudit(tx, {
        action: 'device.key_rotated',
        actorUserId: masterId,
        targetUserId: masterId,
        metadata: { component: kind },
      })
      return issued
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw keyExists()
    throw error
  }
}

/** The board is refused from its next request, because the guard reads the key every time. */
export async function revokeDeviceKey(
  db: PrismaClient,
  masterId: string,
  kind: DeviceComponentKind,
  now = new Date(),
): Promise<void> {
  await db.$transaction(async (tx) => {
    const componentId = await componentIdOf(tx, kind)
    const revoked = await tx.deviceKey.updateMany({
      where: { componentId, revokedAt: null },
      data: { revokedAt: now },
    })
    if (revoked.count === 0) throw noActiveKey()
    // The board starts again from `Belum terhubung`, so its next heartbeat is not a reconnect.
    // Rotate keeps the state: the same board goes Offline until it is flashed.
    // The next board must report the Safe PIN version it applied before the page reads Applied.
    await tx.deviceComponent.update({
      where: { id: componentId },
      data: { connectivity: 'not_connected', appliedConfigVersion: null, configAppliedAt: null },
    })
    await recordAudit(tx, {
      action: 'device.key_revoked',
      actorUserId: masterId,
      targetUserId: masterId,
      metadata: { component: kind },
    })
  })
}

const deviceIdMismatch = () => validationError({ device_id: 'The Device ID does not match.' })

/**
 * JB-014: ends the registration. Every Device Key is revoked, so both boards get 401 from their
 * next request; the boards read as not connected. The SmartSafe, its components, the Safe PIN,
 * and all events, telemetry, and photos stay as history. The next Register starts without a PIN.
 */
export async function deregisterSmartSafe(
  db: PrismaClient,
  masterId: string,
  deviceId: string,
  now = new Date(),
): Promise<DeviceConnection> {
  await db.$transaction(async (tx) => {
    const safe = await tx.smartSafe.findFirst({ where: ACTIVE_SAFE, select: { id: true, number: true } })
    if (!safe) throw notRegistered()
    const formatted = formatDeviceId(safe.number)
    if (deviceId.trim().toUpperCase() !== formatted) throw deviceIdMismatch()

    // Conditional, so of two parallel deregisters only one writes the audit entry.
    const { count } = await tx.smartSafe.updateMany({
      where: { id: safe.id, ...ACTIVE_SAFE },
      data: { deregisteredAt: now },
    })
    if (count === 0) throw notRegistered()
    await tx.deviceKey.updateMany({
      where: { revokedAt: null, component: { smartSafeId: safe.id } },
      data: { revokedAt: now },
    })
    await tx.deviceComponent.updateMany({
      where: { smartSafeId: safe.id },
      data: { connectivity: 'not_connected' },
    })
    await recordAudit(tx, {
      action: 'device.smartsafe_deregistered',
      actorUserId: masterId,
      targetUserId: masterId,
      metadata: { device_id: formatted },
    })
  })
  return getDeviceConnection(db, { includeProvisioning: true, now })
}
