// Static placeholders copied from the Dashboard design reference.
// None of these values come from a device or the API. Replace them with real
// API data once the backend contract exists; do not treat them as live telemetry
// or as alarm thresholds.

export type DemoMetric = {
  id: string
  label: string
  value: string
  unit?: string
  caption: string
}

// Visual tone of the reference rows only; the real event/severity catalogue is TBD.
export type DemoEventTone = 'critical' | 'warning' | 'info'

export type DemoEvent = {
  id: string
  title: string
  source: string
  time: string
  tone: DemoEventTone
}

export type DemoInventoryItem = {
  id: string
  initial: string
  name: string
  description: string
  status: string
}

export const demoMetrics: DemoMetric[] = [
  { id: 'door', label: 'Door status', value: 'Closed', caption: 'Demo state · Reed switch' },
  { id: 'temperature', label: 'Temperature', value: '27.4', unit: '°C', caption: 'Demo value · SHT31' },
  { id: 'humidity', label: 'Humidity', value: '58', unit: '%', caption: 'Demo value · SHT31' },
  { id: 'movement', label: 'Movement', value: 'Stable', caption: 'Demo state · MPU6050' },
]

export const demoEvents: DemoEvent[] = [
  {
    id: 'demo-movement',
    title: 'Unexpected movement detected',
    source: 'MPU6050 · illustrative event',
    time: 'Today · demo data',
    tone: 'critical',
  },
  {
    id: 'demo-door',
    title: 'Door state changed',
    source: 'Reed switch · illustrative event',
    time: 'Today · demo data',
    tone: 'warning',
  },
  {
    id: 'demo-camera',
    title: 'Camera evidence unavailable',
    source: 'ESP32-CAM · not connected',
    time: 'Preview placeholder',
    tone: 'info',
  },
]

export const demoInventory: DemoInventoryItem[] = [
  { id: 'rfid', initial: 'R', name: 'RFID reader', description: 'Access method', status: 'Available in design' },
  { id: 'reed', initial: 'D', name: 'Reed switch', description: 'Door state', status: 'Demo status' },
  { id: 'mpu6050', initial: 'M', name: 'MPU6050', description: 'Motion / shock', status: 'Demo status' },
  { id: 'sht31', initial: 'T', name: 'SHT31', description: 'Temperature + humidity', status: 'Demo values' },
  { id: 'lock', initial: 'L', name: 'Solenoid + buzzer', description: 'Lock / local alarm', status: 'Status not verified' },
  { id: 'indicators', initial: 'I', name: 'LED RGB + TFT', description: 'Local indicators', status: 'Status not verified' },
]
