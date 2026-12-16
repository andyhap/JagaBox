import { Elysia, t } from 'elysia'
import type { PrismaClient } from '../generated/prisma/client'
import type { EvidenceStore } from '../lib/evidence-store'
import { sessionGuard } from '../lib/session-guard'
import {
  deleteEvidence,
  getEvidence,
  getLatestTelemetry,
  getOverview,
  getTelemetryTrend,
  listEvents,
  listEvidence,
  readEvidenceFile,
  REF_PATTERN,
} from '../services/dashboard'

export type SmartSafeRoutesOptions = {
  db: PrismaClient
  evidence: EvidenceStore
  now?: () => number
}

const range = t.Optional(t.Union([t.Literal('24h'), t.Literal('7d'), t.Literal('30d'), t.Literal('90d')]))
const ref = t.Optional(t.String({ pattern: REF_PATTERN }))
const cursor = t.Optional(t.String({ maxLength: 200 }))
const page = t.Optional(t.Numeric({ minimum: 1, maximum: 100_000, multipleOf: 1 }))
const limit = t.Optional(t.Numeric({ minimum: 1, maximum: 50, multipleOf: 1 }))
const photoId = t.Object({ id: t.String({ format: 'uuid' }) })

// Dashboard, Monitoring, Alerts & Events, and Camera & Evidence (contract in
// docs/system-design/api-contracts.md, section 3). Master and Member read everything; only the
// Master deletes a photo (docs/system-design/authorization.md).
export function smartSafeRoutes({ db, evidence, now = Date.now }: SmartSafeRoutesOptions) {
  const at = () => new Date(now())

  return new Elysia({ prefix: '/api/v1/smartsafe' })
    .use(sessionGuard(db))
    .onAfterHandle(({ set }) => {
      // The photo file sets its own caching.
      set.headers['cache-control'] ??= 'no-store'
    })
    .get('/overview', () => getOverview(db, at()), { session: 'active' })
    .get('/telemetry/latest', () => getLatestTelemetry(db, at()), { session: 'active' })
    .get('/telemetry/trend', () => getTelemetryTrend(db, at()), { session: 'active' })
    .get('/events', ({ query }) => listEvents(db, query, at()), {
      session: 'active',
      query: t.Object({
        range,
        severity: t.Optional(t.Union([t.Literal('info'), t.Literal('warning'), t.Literal('critical')])),
        code: t.Optional(t.String({ maxLength: 64 })),
        source: t.Optional(t.Union([t.Literal('esp32'), t.Literal('esp32_cam'), t.Literal('server')])),
        ref,
        limit,
        page,
        cursor,
      }),
    })
    .get('/evidence', ({ query }) => listEvidence(db, query, at()), {
      session: 'active',
      query: t.Object({
        range,
        reason: t.Optional(t.Union([t.Literal('door_forced'), t.Literal('shock'), t.Literal('access_failed')])),
        ref,
        limit,
        page,
        cursor,
      }),
    })
    .get('/evidence/:id', ({ params }) => getEvidence(db, params.id), { session: 'active', params: photoId })
    .get(
      '/evidence/:id/file',
      async ({ params, headers, set }) => {
        const { bytes, etag } = await readEvidenceFile(db, evidence, params.id)
        // Private to the signed-in viewer; revalidated every time so a deleted photo stops showing.
        set.headers['cache-control'] = 'private, no-cache'
        set.headers.etag = etag
        set.headers['x-content-type-options'] = 'nosniff'
        if (headers['if-none-match'] === etag) {
          set.status = 304
          return null
        }
        set.headers['content-type'] = 'image/jpeg'
        set.headers['content-disposition'] = 'inline'
        return new Response(bytes, { headers: set.headers as Record<string, string> })
      },
      { session: 'active', params: photoId },
    )
    .delete(
      '/evidence/:id',
      async ({ auth, params, set }) => {
        await deleteEvidence(db, evidence, auth.session.user.id, params.id)
        set.status = 204
      },
      { session: 'master', params: photoId },
    )
}
