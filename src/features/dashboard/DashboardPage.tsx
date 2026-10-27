import { AlertsPanel } from './components/AlertsPanel'
import { DashboardHeader } from './components/DashboardHeader'
import { DeviceMapPanel } from './components/DeviceMapPanel'
import { EvidencePanel } from './components/EvidencePanel'
import { InventoryPanel } from './components/InventoryPanel'
import { MetricCard } from './components/MetricCard'
import { PreviewBanner } from './components/PreviewBanner'
import { demoEvents, demoInventory, demoMetrics } from './demoData'
import './Dashboard.css'

export function DashboardPage() {
  return (
    <div className="dashboard">
      <DashboardHeader />
      <PreviewBanner />

      <section className="metric-grid" aria-label="Key readings (demo values)">
        {demoMetrics.map((metric) => (
          <MetricCard key={metric.id} metric={metric} />
        ))}
      </section>

      <div className="dashboard-grid">
        <DeviceMapPanel />
        <AlertsPanel events={demoEvents} />
        <InventoryPanel items={demoInventory} />
        <EvidencePanel />
      </div>

      <footer className="dashboard-footer">SmartSafe dashboard · Design preview</footer>
    </div>
  )
}
