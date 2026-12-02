import type { Overview } from '../../lib/api/endpoints'
import { liveState, readingsAreOld } from '../../lib/deviceData'
import type { LiveState } from '../../lib/deviceData'
import { formatNumber } from '../../lib/formatNumber'
import { useT } from '../../lib/i18n'
import type { MessageKey } from '../../lib/i18n'
import {
  deviceStatusLabels,
  formatAgo,
  formatDeviceTimeWithAgo,
} from '../../features/settings/device-connection/deviceConnectionStatus'
import './LiveData.css'

const descriptions: Record<LiveState, MessageKey> = {
  loading: 'shellDevice.loading',
  not_registered: 'live.notRegistered',
  not_connected: 'live.notConnected',
  offline: 'live.offline',
  stale: 'live.stale',
  online: 'live.online',
}

const dotTone: Record<LiveState, string> = {
  loading: 'neutral',
  not_registered: 'neutral',
  not_connected: 'neutral',
  offline: 'offline',
  stale: 'stale',
  online: 'online',
}

type LiveProps = { overview: Overview | null; error: unknown; now: number }

/** The status line above the readings: board state, what it means, and the last sync. */
export function LiveBanner({ overview, error, now }: LiveProps) {
  const t = useT()
  const state = liveState(overview)
  const controller = overview?.components.find((component) => component.kind === 'esp32')
  const status =
    state === 'loading' || state === 'not_registered'
      ? t('state.unknown')
      : state === 'stale'
        ? t('state.stale')
        : t(deviceStatusLabels[controller?.status ?? 'not_connected'].label)
  const lastSync = controller?.last_seen_at
  const tone = dotTone[state]

  return (
    <section className="preview-banner" aria-label={t('live.label')} aria-live="polite">
      <span className={`preview-banner__icon preview-banner__icon--${tone}`} aria-hidden="true">
        {state === 'online' ? '✓' : state === 'offline' || state === 'stale' ? '!' : 'i'}
      </span>
      <div className="preview-banner__text">
        <h2 className="preview-banner__title">
          {state === 'not_registered' ? t('shellDevice.notRegistered') : t('shellDevice.title', { status })}
        </h2>
        <p className="preview-banner__description">{error && overview ? t('live.error') : t(descriptions[state])}</p>
      </div>
      <p className="status-pill">
        <span className={`status-pill__dot status-pill__dot--${tone}`} aria-hidden="true" />
        <span className="status-pill__label">{status}</span>
        <span className="status-pill__meta">
          {t('preview.lastSync')} {lastSync ? formatDeviceTimeWithAgo(lastSync, now, t) : '—'}
        </span>
      </p>
    </section>
  )
}

type Metric = { id: string; label: MessageKey; value: string | null; unit?: string; caption: string }

/** Door, temperature, humidity, and lock. The lock card replaces Movement (JB-009 decisions). */
export function LiveMetricGrid({ overview, now }: Omit<LiveProps, 'error'>) {
  const t = useT()
  const telemetry = overview?.telemetry ?? null
  const old = readingsAreOld(liveState(overview), telemetry)
  const time = telemetry ? formatAgo(telemetry.received_at, now, t) : ''
  const caption = (source: string) =>
    !telemetry ? t('metric.noReading') : telemetry.stale ? t('metric.staleCaption', { time }) : `${source} · ${time}`
  const sht = (value: number | null | undefined, digits: number) =>
    value === null || value === undefined ? null : formatNumber(value, digits, t)

  const metrics: Metric[] = [
    {
      id: 'door',
      label: 'metric.door',
      value: telemetry ? t(telemetry.door === 'open' ? 'metric.open' : 'metric.closed') : null,
      caption: caption(t('metric.doorLive')),
    },
    {
      id: 'temperature',
      label: 'metric.temperature',
      value: sht(telemetry?.temperature_c, 1),
      unit: '°C',
      caption: telemetry && telemetry.temperature_c === null ? t('metric.noValid') : caption(t('metric.sht31Live')),
    },
    {
      id: 'humidity',
      label: 'metric.humidity',
      value: sht(telemetry?.humidity_pct, 0),
      unit: '%',
      caption: telemetry && telemetry.humidity_pct === null ? t('metric.noValid') : caption(t('metric.sht31Live')),
    },
    {
      id: 'lock',
      label: 'metric.lock',
      value: telemetry ? t(telemetry.lock === 'locked' ? 'metric.locked' : 'metric.unlocked') : null,
      caption: caption(t('metric.lockLive')),
    },
  ]

  return (
    <section className="metric-grid" aria-label={t('metric.gridLabel')}>
      {metrics.map((metric) => (
        <article key={metric.id} className={`metric-card${old ? ' is-old' : ''}`}>
          <h2 className="metric-card__label">{t(metric.label)}</h2>
          <p className="metric-card__value">
            {metric.value ?? '—'}
            {metric.value !== null && metric.unit && <span className="metric-card__unit">{metric.unit}</span>}
          </p>
          <p className={`metric-card__caption${telemetry?.stale ? ' metric-card__caption--stale' : ''}`}>
            {metric.caption}
          </p>
        </article>
      ))}
    </section>
  )
}
