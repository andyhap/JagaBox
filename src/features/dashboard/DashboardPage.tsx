import { PageHeader } from '../../components/layout/PageHeader'
import { MetricGrid } from '../../components/ui/MetricGrid'
import { PreviewBanner } from '../../components/ui/PreviewBanner'
import { AlertsPanel } from './components/AlertsPanel'
import { DeviceMapPanel } from './components/DeviceMapPanel'
import { EvidencePanel } from './components/EvidencePanel'
import { InventoryPanel } from './components/InventoryPanel'
import { demoEvents, demoInventory } from './demoData'
import './Dashboard.css'

export function DashboardPage() {
  return (
    <div className="page">
      <PageHeader
        title="Dashboard overview"
        subtitle="Monitor your SmartSafe device and review recent activity."
      />
      <PreviewBanner />
      <MetricGrid />

      <div className="page-grid dashboard-grid">
        <DeviceMapPanel />
        <AlertsPanel events={demoEvents} />
        <InventoryPanel items={demoInventory} />
        <EvidencePanel />
      </div>

      <footer className="page-footer">SmartSafe dashboard · Design preview</footer>
    </div>
  )
}
