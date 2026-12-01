import type { MessageKey } from '../../lib/i18n'

// Static placeholders copied from the Dashboard design reference.
// None of these values come from a device or the API. Replace them with real
// API data once the backend contract exists; do not treat them as live telemetry
// or as alarm thresholds. Metric cards shared with Monitoring live in lib/demoMetrics.ts.
// Texts are message keys, shown in the chosen language.

// Visual tone of the reference rows only; the real event/severity catalogue is TBD.
export type DemoEventTone = 'critical' | 'warning' | 'info'

export type DemoEvent = {
  id: string
  title: MessageKey
  source: MessageKey
  time: MessageKey
  tone: DemoEventTone
}

export type DemoInventoryItem = {
  id: string
  initial: string
  name: MessageKey
  description: MessageKey
  status: MessageKey
}

export const demoEvents: DemoEvent[] = [
  {
    id: 'demo-movement',
    title: 'sample.movementDetected',
    source: 'dashboard.event.movementSource',
    time: 'dashboard.event.today',
    tone: 'critical',
  },
  {
    id: 'demo-door',
    title: 'dashboard.event.door',
    source: 'dashboard.event.doorSource',
    time: 'dashboard.event.today',
    tone: 'warning',
  },
  {
    id: 'demo-camera',
    title: 'dashboard.event.camera',
    source: 'dashboard.event.cameraSource',
    time: 'dashboard.event.placeholder',
    tone: 'info',
  },
]

export const demoInventory: DemoInventoryItem[] = [
  {
    id: 'rfid',
    initial: 'R',
    name: 'component.rfidReader',
    description: 'component.accessMethod',
    status: 'dashboard.inventory.inDesign',
  },
  {
    id: 'reed',
    initial: 'D',
    name: 'component.reedSwitch',
    description: 'component.doorState',
    status: 'dashboard.inventory.demoStatus',
  },
  {
    id: 'mpu6050',
    initial: 'M',
    name: 'component.mpu6050',
    description: 'component.motion',
    status: 'dashboard.inventory.demoStatus',
  },
  {
    id: 'sht31',
    initial: 'T',
    name: 'component.sht31',
    description: 'component.tempHumidity',
    status: 'dashboard.inventory.demoValues',
  },
  {
    id: 'lock',
    initial: 'L',
    name: 'component.lockBuzzer',
    description: 'component.lockAlarm',
    status: 'dashboard.inventory.notVerified',
  },
  {
    id: 'indicators',
    initial: 'I',
    name: 'component.indicators',
    description: 'component.localIndicators',
    status: 'dashboard.inventory.notVerified',
  },
]
