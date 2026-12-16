import { PageHeader } from '../../components/layout/PageHeader'
import { LiveBanner, LiveMetricGrid } from '../../components/ui/LiveStatus'
import { errorMessage } from '../../lib/api/client'
import { fetchOverview } from '../../lib/api/endpoints'
import { useT } from '../../lib/i18n'
import { useNow, usePolling } from '../../lib/usePolling'
import { AlertsPanel } from './components/AlertsPanel'
import { DeviceMapPanel } from './components/DeviceMapPanel'
import { EvidencePanel } from './components/EvidencePanel'
import { InventoryPanel } from './components/InventoryPanel'
import './Dashboard.css'

export function DashboardPage() {
  const t = useT()
  const now = useNow()
  const { data: overview, error } = usePolling(fetchOverview, 'overview')

  return (
    <div className="page">
      <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle')} />
      <LiveBanner overview={overview} error={error} now={now} />
      {error && !overview ? <p className="live-error" role="alert">{errorMessage(error, t)}</p> : null}
      <LiveMetricGrid overview={overview} now={now} />

      <div className="page-grid dashboard-grid">
        <DeviceMapPanel overview={overview} ready={overview !== null || error !== null} />
        <AlertsPanel overview={overview} now={now} />
        <InventoryPanel overview={overview} />
        <EvidencePanel overview={overview} now={now} />
      </div>

      <footer className="page-footer">{t('common.footer')}</footer>
    </div>
  )
}
