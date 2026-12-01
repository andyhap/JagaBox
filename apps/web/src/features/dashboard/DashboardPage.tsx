import { PageHeader } from '../../components/layout/PageHeader'
import { MetricGrid } from '../../components/ui/MetricGrid'
import { PreviewBanner } from '../../components/ui/PreviewBanner'
import { useT } from '../../lib/i18n'
import { AlertsPanel } from './components/AlertsPanel'
import { DeviceMapPanel } from './components/DeviceMapPanel'
import { EvidencePanel } from './components/EvidencePanel'
import { InventoryPanel } from './components/InventoryPanel'
import { demoEvents, demoInventory } from './demoData'
import './Dashboard.css'

export function DashboardPage() {
  const t = useT()
  return (
    <div className="page">
      <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle')} />
      <PreviewBanner />
      <MetricGrid />

      <div className="page-grid dashboard-grid">
        <DeviceMapPanel />
        <AlertsPanel events={demoEvents} />
        <InventoryPanel items={demoInventory} />
        <EvidencePanel />
      </div>

      <footer className="page-footer">{t('common.footerPreview')}</footer>
    </div>
  )
}
