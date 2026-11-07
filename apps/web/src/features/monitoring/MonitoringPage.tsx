import { useMemo, useState } from 'react'
import { PageHeader } from '../../components/layout/PageHeader'
import { MetricGrid } from '../../components/ui/MetricGrid'
import { PreviewBanner } from '../../components/ui/PreviewBanner'
import { moveSamplesToRecentDays } from '../../lib/sampleDates'
import { ActuatorStatusPanel } from './components/ActuatorStatusPanel'
import { DeviceHealthPanel } from './components/DeviceHealthPanel'
import { SensorReadingsPanel } from './components/SensorReadingsPanel'
import { SensorTrendsPanel } from './components/SensorTrendsPanel'
import { demoActuators, demoDeviceHealth, demoReadings, demoTrends } from './demoData'
import './Monitoring.css'

export function MonitoringPage() {
  const [now] = useState(() => Date.now())
  // The sample readings keep their design dates, so move them to the last day, like
  // the Alerts & Events and Camera & Evidence samples.
  const readings = useMemo(() => moveSamplesToRecentDays(demoReadings, 'updatedAt', now), [now])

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
        <SensorReadingsPanel readings={readings} />
        <ActuatorStatusPanel actuators={demoActuators} />
      </div>

      <footer className="page-footer">SmartSafe dashboard · Design preview</footer>
    </div>
  )
}
