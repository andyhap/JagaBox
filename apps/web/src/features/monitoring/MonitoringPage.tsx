import { PageHeader } from '../../components/layout/PageHeader'
import { MetricGrid } from '../../components/ui/MetricGrid'
import { PreviewBanner } from '../../components/ui/PreviewBanner'
import { ActuatorStatusPanel } from './components/ActuatorStatusPanel'
import { DeviceHealthPanel } from './components/DeviceHealthPanel'
import { SensorReadingsPanel } from './components/SensorReadingsPanel'
import { SensorTrendsPanel } from './components/SensorTrendsPanel'
import { demoActuators, demoDeviceHealth, demoReadings, demoTrends } from './demoData'
import './Monitoring.css'

export function MonitoringPage() {
  return (
    <div className="page monitoring">
      <PageHeader
        title="Monitoring"
        subtitle="Current sensor readings, historical trends, and device health."
      />
      <PreviewBanner />
      <MetricGrid />

      <div className="page-grid monitoring-grid">
        <SensorTrendsPanel series={demoTrends} />
        <DeviceHealthPanel devices={demoDeviceHealth} />
        <SensorReadingsPanel readings={demoReadings} />
        <ActuatorStatusPanel actuators={demoActuators} />
      </div>

      <footer className="page-footer">SmartSafe dashboard · Design preview</footer>
    </div>
  )
}
