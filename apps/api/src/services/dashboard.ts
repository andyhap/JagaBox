import type { AlarmReason, EventSeverity, Prisma, PrismaClient } from '../generated/prisma/client'
import { recordAudit } from '../lib/audit'
import { ApiError, validationError } from '../lib/errors'
import { EVENT_CATALOGUE } from '../lib/event-catalogue'
import type { EventCode } from '../lib/event-catalogue'
import type { EvidenceStore } from '../lib/evidence-store'
import { MAX_READING_GAP_MS } from './device-telemetry'
import { ACTIVE_SAFE, formatDeviceId, getDeviceConnection } from './device-registry'
import { decodeCursor, encodeCursor } from './notifications'

// Read routes for the Dashboard, Monitoring, Alerts & Events, and Camera & Evidence screens
// (settled with the project owner on 3 Dec 2026).
// Nothing here returns a storage key, a Device Key, an RFID identifier, or PIN data.

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/** A reading older than this is Stale (device-communication.md, section 7). */
export const STALE_AFTER_MS = MAX_READING_GAP_MS
export const TREND_WINDOW_MS = DAY_MS
export const TREND_BUCKET_MS = 5 * MINUTE_MS

export const RANGES = { '24h': DAY_MS, '7d': 7 * DAY_MS, '30d': 30 * DAY_MS, '90d': 90 * DAY_MS } as const
export type RangeKey = keyof typeof RANGES
export const DEFAULT_RANGE: RangeKey = '30d'

export const EVENT_SOURCES = ['esp32', 'esp32_cam', 'server'] as const
export type EventSource = (typeof EVENT_SOURCES)[number]

/** The short reference shown on screen: the first 8 hex characters of the row UUID. */
export const REF_LENGTH = 8
export const REF_PATTERN = '^[0-9a-fA-F]{4,8}$'
const RECENT_EVENTS = 5
// More matches than one page cannot happen for an 8-character prefix in practice; the cap
// only bounds the query when a short prefix is typed.
const MAX_REF_MATCHES = 200

const refOf = (id: string) => id.slice(0, REF_LENGTH)

const sinceOf = (range: RangeKey, now: Date) => new Date(now.getTime() - RANGES[range])

function positionOf(cursor: string | undefined) {
  if (cursor === undefined) return undefined
  const position = decodeCursor(cursor)
  if (!position) throw validationError({ cursor: 'Start again from the first page.' })
  return position
}

const afterPosition = (position: { createdAt: Date; id: string }) => ({
  OR: [
    { receivedAt: { lt: position.createdAt } },
    { receivedAt: position.createdAt, id: { lt: position.id } },
  ],
})

// The web numbers its pages (`page`); the mobile apps scroll on with `cursor`, which wins when both are sent.
// One extra row tells either one whether a next page exists.
const pageWindow = (byCursor: boolean, page: number, limit: number) => ({
  skip: byCursor ? 0 : (page - 1) * limit,
  take: limit + 1,
})

// Telemetry

const TELEMETRY_FIELDS = {
  occurredAt: true,
  receivedAt: true,
  temperatureC: true,
  humidityPct: true,
  doorState: true,
  lockState: true,
} as const satisfies Prisma.TelemetryReadingSelect

type TelemetryRecord = Prisma.TelemetryReadingGetPayload<{ select: typeof TELEMETRY_FIELDS }>

export type TelemetryView = {
  received_at: string
  occurred_at: string | null
  temperature_c: number | null
  humidity_pct: number | null
  door: 'open' | 'closed'
  lock: 'locked' | 'unlocked'
  stale: boolean
}

function telemetryView(reading: TelemetryRecord, now: Date): TelemetryView {
  return {
    received_at: reading.receivedAt.toISOString(),
    occurred_at: reading.occurredAt?.toISOString() ?? null,
    temperature_c: reading.temperatureC,
    humidity_pct: reading.humidityPct,
    door: reading.doorState,
    lock: reading.lockState,
    stale: now.getTime() - reading.receivedAt.getTime() > STALE_AFTER_MS,
  }
}

async function latestReading(db: PrismaClient, now: Date): Promise<TelemetryView | null> {
  // Live values come from the registered SmartSafe only; a deregistered one's readings are
  // history (trend, events, photos), never the current state.
  const reading = await db.telemetryReading.findFirst({
    where: { component: { smartSafe: ACTIVE_SAFE } },
    orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
    select: TELEMETRY_FIELDS,
  })
  return reading ? telemetryView(reading, now) : null
}

export async function getLatestTelemetry(db: PrismaClient, now: Date) {
  return { telemetry: await latestReading(db, now), stale_after_s: STALE_AFTER_MS / 1000 }
}

type TrendRow = {
  bucket: Date
  samples: bigint
  temperature_avg: number | null
  temperature_min: number | null
  temperature_max: number | null
  humidity_avg: number | null
  humidity_min: number | null
  humidity_max: number | null
}

const round = (value: number | null) => (value === null ? null : Math.round(value * 10) / 10)

/** The last 24 hours in 5-minute buckets (server time). Buckets without readings are left out. */
export async function getTelemetryTrend(db: PrismaClient, now: Date) {
  const since = new Date(now.getTime() - TREND_WINDOW_MS)
  const rows = await db.$queryRaw<TrendRow[]>`
    SELECT date_bin('5 minutes', received_at, TIMESTAMPTZ '2026-01-01T00:00:00Z') AS bucket,
           count(*) AS samples,
           avg(temperature_c) AS temperature_avg, min(temperature_c) AS temperature_min, max(temperature_c) AS temperature_max,
           avg(humidity_pct) AS humidity_avg, min(humidity_pct) AS humidity_min, max(humidity_pct) AS humidity_max
    FROM telemetry_readings
    WHERE received_at >= ${since} AND received_at <= ${now}
    GROUP BY bucket
    ORDER BY bucket`
  return {
    since: since.toISOString(),
    until: now.toISOString(),
    bucket_s: TREND_BUCKET_MS / 1000,
    points: rows.map((row) => ({
      at: row.bucket.toISOString(),
      samples: Number(row.samples),
      temperature_c: { avg: round(row.temperature_avg), min: round(row.temperature_min), max: round(row.temperature_max) },
      humidity_pct: { avg: round(row.humidity_avg), min: round(row.humidity_min), max: round(row.humidity_max) },
    })),
  }
}

// The SmartSafe a row came from. `deregistered` marks history of a SmartSafe that
// was deregistered; the screens label only those rows with the Device ID.

const SAFE_OF = { select: { number: true, deregisteredAt: true } } as const

export type SafeOrigin = { device_id: string; deregistered: boolean }

const originOf = (safe: { number: number; deregisteredAt: Date | null }): SafeOrigin => ({
  device_id: formatDeviceId(safe.number),
  deregistered: safe.deregisteredAt !== null,
})

// Events

const EVENT_FIELDS = {
  id: true,
  deviceEventId: true,
  code: true,
  severity: true,
  payload: true,
  occurredAt: true,
  receivedAt: true,
  component: { select: { kind: true, smartSafe: SAFE_OF } },
  evidence: { select: { id: true }, orderBy: [{ receivedAt: 'asc' as const }, { id: 'asc' as const }] },
} as const satisfies Prisma.DeviceEventSelect

type EventRecord = Prisma.DeviceEventGetPayload<{ select: typeof EVENT_FIELDS }>

export type EventView = {
  id: string
  ref: string
  code: string
  severity: EventSeverity
  source: EventSource
  payload: Prisma.JsonValue
  occurred_at: string | null
  received_at: string
  evidence: { id: string; ref: string }[]
  smart_safe: SafeOrigin
}

function eventView(event: EventRecord): EventView {
  return {
    id: event.id,
    ref: refOf(event.id),
    code: event.code,
    severity: event.severity,
    // Server events are stored without the board's event id.
    source: event.deviceEventId === null ? 'server' : event.component.kind,
    payload: event.payload,
    occurred_at: event.occurredAt?.toISOString() ?? null,
    received_at: event.receivedAt.toISOString(),
    evidence: event.evidence.map(({ id }) => ({ id, ref: refOf(id) })),
    smart_safe: originOf(event.component.smartSafe),
  }
}

/** Row ids whose UUID starts with the reference, lowercase. */
async function idsByRef(db: PrismaClient, table: 'device_events' | 'evidence_photos', ref: string) {
  const prefix = `${ref.toLowerCase()}%`
  const rows =
    table === 'device_events'
      ? await db.$queryRaw<{ id: string }[]>`SELECT id::text AS id FROM device_events WHERE id::text LIKE ${prefix} LIMIT ${MAX_REF_MATCHES}`
      : await db.$queryRaw<{ id: string }[]>`SELECT id::text AS id FROM evidence_photos WHERE id::text LIKE ${prefix} LIMIT ${MAX_REF_MATCHES}`
  return rows.map(({ id }) => id)
}

function sourceFilter(source: EventSource | undefined): Prisma.DeviceEventWhereInput | undefined {
  if (source === undefined) return undefined
  if (source === 'server') return { deviceEventId: null }
  return { deviceEventId: { not: null }, component: { kind: source } }
}

export type EventQuery = {
  range?: RangeKey
  severity?: EventSeverity
  code?: string
  source?: EventSource
  ref?: string
  limit?: number
  page?: number
  cursor?: string
}

export async function listEvents(db: PrismaClient, query: EventQuery, now: Date) {
  const { range = DEFAULT_RANGE, severity, code, source, ref, limit = 20, page = 1, cursor } = query
  if (code !== undefined && !(code in EVENT_CATALOGUE)) throw validationError({ code: 'Unknown event code.' })
  const position = positionOf(cursor)
  const since = sinceOf(range, now)
  const ids = ref === undefined ? undefined : await idsByRef(db, 'device_events', ref)

  const bySource = sourceFilter(source)
  const filters: Prisma.DeviceEventWhereInput[] = [
    { receivedAt: { gte: since } },
    ...(severity ? [{ severity }] : []),
    ...(code ? [{ code }] : []),
    ...(ids ? [{ id: { in: ids } }] : []),
    ...(bySource ? [bySource] : []),
  ]

  const [rows, total] = await Promise.all([
    db.deviceEvent.findMany({
      where: { AND: [...filters, ...(position ? [afterPosition(position)] : [])] },
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      ...pageWindow(position !== undefined, page, limit),
      select: EVENT_FIELDS,
    }),
    db.deviceEvent.count({ where: { AND: filters } }),
  ])

  const rowsOnPage = rows.slice(0, limit)
  const last = rowsOnPage.at(-1)
  return {
    since: since.toISOString(),
    events: rowsOnPage.map(eventView),
    next_cursor: rows.length > limit && last ? encodeCursor({ createdAt: last.receivedAt, id: last.id }) : null,
    page: position ? null : page,
    total,
  }
}

// Evidence

const EVIDENCE_FIELDS = {
  id: true,
  reason: true,
  width: true,
  height: true,
  byteSize: true,
  capturedAt: true,
  receivedAt: true,
  event: { select: { id: true, code: true, severity: true } },
  component: { select: { smartSafe: SAFE_OF } },
} as const satisfies Prisma.EvidencePhotoSelect

type EvidenceRecord = Prisma.EvidencePhotoGetPayload<{ select: typeof EVIDENCE_FIELDS }>

export type EvidenceView = {
  id: string
  ref: string
  reason: AlarmReason
  event: { id: string; ref: string; code: string; severity: EventSeverity } | null
  captured_at: string | null
  received_at: string
  width: number
  height: number
  byte_size: number
  file_url: string
  smart_safe: SafeOrigin
}

function evidenceView(photo: EvidenceRecord): EvidenceView {
  return {
    id: photo.id,
    ref: refOf(photo.id),
    reason: photo.reason,
    event: photo.event && { ...photo.event, ref: refOf(photo.event.id) },
    captured_at: photo.capturedAt?.toISOString() ?? null,
    received_at: photo.receivedAt.toISOString(),
    width: photo.width,
    height: photo.height,
    byte_size: photo.byteSize,
    file_url: `/api/v1/smartsafe/evidence/${photo.id}/file`,
    smart_safe: originOf(photo.component.smartSafe),
  }
}

const uploadFailuresSince = (db: PrismaClient, since: Date) =>
  db.deviceEvent.count({ where: { code: 'camera.upload_failed' satisfies EventCode, receivedAt: { gte: since } } })

export type EvidenceQuery = {
  range?: RangeKey
  reason?: AlarmReason
  ref?: string
  limit?: number
  page?: number
  cursor?: string
}

export async function listEvidence(db: PrismaClient, query: EvidenceQuery, now: Date) {
  const { range = DEFAULT_RANGE, reason, ref, limit = 24, page = 1, cursor } = query
  const position = positionOf(cursor)
  const since = sinceOf(range, now)
  const ids = ref === undefined ? undefined : await idsByRef(db, 'evidence_photos', ref)
  const inRange = { receivedAt: { gte: since } }

  const filters: Prisma.EvidencePhotoWhereInput[] = [
    inRange,
    ...(reason ? [{ reason }] : []),
    ...(ids ? [{ id: { in: ids } }] : []),
  ]

  const [rows, total, photos, linked, uploadFailures] = await Promise.all([
    db.evidencePhoto.findMany({
      where: { AND: [...filters, ...(position ? [afterPosition(position)] : [])] },
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      ...pageWindow(position !== undefined, page, limit),
      select: EVIDENCE_FIELDS,
    }),
    db.evidencePhoto.count({ where: { AND: filters } }),
    db.evidencePhoto.count({ where: inRange }),
    db.evidencePhoto.count({ where: { ...inRange, eventId: { not: null } } }),
    uploadFailuresSince(db, new Date(now.getTime() - DAY_MS)),
  ])

  const rowsOnPage = rows.slice(0, limit)
  const last = rowsOnPage.at(-1)
  return {
    since: since.toISOString(),
    // The summary counts the whole range, not the reason or reference filter.
    summary: { photos, linked, upload_failures_24h: uploadFailures },
    evidence: rowsOnPage.map(evidenceView),
    next_cursor: rows.length > limit && last ? encodeCursor({ createdAt: last.receivedAt, id: last.id }) : null,
    page: position ? null : page,
    total,
  }
}

const photoNotFound = () => new ApiError(404, 'not_found', 'This photo no longer exists.')

export async function getEvidence(db: PrismaClient, id: string): Promise<EvidenceView> {
  const photo = await db.evidencePhoto.findUnique({ where: { id }, select: EVIDENCE_FIELDS })
  if (!photo) throw photoNotFound()
  return evidenceView(photo)
}

/** The photo's bytes and its hash for the ETag. 404 when the row or the file is gone. */
export async function readEvidenceFile(db: PrismaClient, store: EvidenceStore, id: string) {
  const photo = await db.evidencePhoto.findUnique({ where: { id }, select: { storageKey: true, sha256: true } })
  if (!photo) throw photoNotFound()
  const bytes = await store.read(photo.storageKey)
  if (!bytes) throw photoNotFound()
  return { bytes, etag: `"${photo.sha256}"` }
}

/**
 * Master only. Removes the file first, then the row with its audit entry, the same order as
 * the retention cleanup: a failure leaves a row without a file (404 on read, delete again),
 * never a file without a row.
 */
export async function deleteEvidence(db: PrismaClient, store: EvidenceStore, actorId: string, id: string) {
  const photo = await db.evidencePhoto.findUnique({ where: { id }, select: { storageKey: true, reason: true } })
  if (!photo) throw photoNotFound()
  await store.remove(photo.storageKey)
  await db.$transaction(async (tx) => {
    const { count } = await tx.evidencePhoto.deleteMany({ where: { id } })
    if (count === 0) throw photoNotFound()
    await recordAudit(tx, {
      action: 'evidence.deleted',
      targetUserId: actorId,
      actorUserId: actorId,
      metadata: { evidence_id: id, reason: photo.reason },
    })
  })
}

// Overview

export async function getOverview(db: PrismaClient, now: Date) {
  const dayAgo = new Date(now.getTime() - DAY_MS)
  const [connection, telemetry, recent, bySeverity, uploadFailures, photos24h, latestPhoto] = await Promise.all([
    getDeviceConnection(db, { includeProvisioning: false, now }),
    latestReading(db, now),
    db.deviceEvent.findMany({
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      take: RECENT_EVENTS,
      select: EVENT_FIELDS,
    }),
    db.deviceEvent.groupBy({ by: ['severity'], where: { receivedAt: { gte: dayAgo } }, _count: { _all: true } }),
    uploadFailuresSince(db, dayAgo),
    db.evidencePhoto.count({ where: { receivedAt: { gte: dayAgo } } }),
    db.evidencePhoto.findFirst({ orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }], select: EVIDENCE_FIELDS }),
  ])

  const countOf = (severity: EventSeverity) => bySeverity.find((row) => row.severity === severity)?._count._all ?? 0
  return {
    smart_safe: connection.smart_safe,
    components: connection.components,
    telemetry,
    recent_events: recent.map(eventView),
    last_24h: {
      events: { info: countOf('info'), warning: countOf('warning'), critical: countOf('critical') },
      photos: photos24h,
      upload_failures: uploadFailures,
    },
    latest_evidence: latestPhoto ? evidenceView(latestPhoto) : null,
  }
}
