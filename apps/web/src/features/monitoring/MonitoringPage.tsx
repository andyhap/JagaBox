import { PageHeader } from '../../components/layout/PageHeader'
import { LiveBanner, LiveMetricGrid } from '../../components/ui/LiveStatus'
import { errorMessage } from '../../lib/api/client'
import { fetchOverview, fetchTelemetryTrend } from '../../lib/api/endpoints'
import { liveState, readingsAreOld } from '../../lib/deviceData'
import { useT } from '../../lib/i18n'
import { useNow, usePolling } from '../../lib/usePolling'
import { ActuatorStatusPanel } from './components/ActuatorStatusPanel'
import { DeviceHealthPanel } from './components/DeviceHealthPanel'
import { SensorReadingsPanel } from './components/SensorReadingsPanel'
import { SensorTrendsPanel } from './components/SensorTrendsPanel'
import './Monitoring.css'

// Telemetry arrives every 60 s, so the trend reloads once a minute; the overview every 15 s.
const TREND_POLL_MS = 60_000

export function MonitoringPage() {
  const t = useT()
  const now = useNow()
  const { data: overview, error } = usePolling(fetchOverview, 'overview')
  const { data: trend } = usePolling(fetchTelemetryTrend, 'trend', TREND_POLL_MS)
  const telemetry = overview?.telemetry ?? null

  return (
    <div className="page monitoring">
      <PageHeader title={t('page.monitoring')} subtitle={t('monitoring.subtitle')} />
      <LiveBanner overview={overview} error={error} now={now} />
      {error && !overview ? <p className="live-error" role="alert">{errorMessage(error, t)}</p> : null}
      <LiveMetricGrid overview={overview} now={now} />

      <div className="page-grid monitoring-grid">
        <SensorTrendsPanel trend={trend} />
        <DeviceHealthPanel overview={overview} now={now} />
        <SensorReadingsPanel telemetry={telemetry} old={readingsAreOld(liveState(overview), telemetry)} />
        <ActuatorStatusPanel telemetry={telemetry} />
      </div>

      <footer className="page-footer">{t('common.footer')}</footer>
    </div>
  )
}
