// Static placeholders shared by the Dashboard and Monitoring design previews.
// They do not come from a device or the API and are not alarm thresholds.

export type DemoMetric = {
  id: string
  label: string
  value: string
  unit?: string
  caption: string
}

export const demoMetrics: DemoMetric[] = [
  { id: 'door', label: 'Door status', value: 'Closed', caption: 'Demo state · Reed switch' },
  { id: 'temperature', label: 'Temperature', value: '27.4', unit: '°C', caption: 'Demo value · SHT31' },
  { id: 'humidity', label: 'Humidity', value: '58', unit: '%', caption: 'Demo value · SHT31' },
  { id: 'movement', label: 'Movement', value: 'Stable', caption: 'Demo state · MPU6050' },
]
