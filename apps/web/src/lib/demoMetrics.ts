import type { MessageKey } from './i18n'

// Static placeholders shared by the Dashboard and Monitoring design previews.
// They do not come from a device or the API and are not alarm thresholds.

export type DemoMetric = {
  id: string
  label: MessageKey
  // A word such as "Closed", or a reading shown with `digits` decimals in the chosen language.
  value: MessageKey | number
  digits?: number
  unit?: string
  caption: MessageKey
}

export const demoMetrics: DemoMetric[] = [
  { id: 'door', label: 'metric.door', value: 'metric.closed', caption: 'metric.doorCaption' },
  {
    id: 'temperature',
    label: 'metric.temperature',
    value: 27.4,
    digits: 1,
    unit: '°C',
    caption: 'metric.sht31Caption',
  },
  { id: 'humidity', label: 'metric.humidity', value: 58, unit: '%', caption: 'metric.sht31Caption' },
  { id: 'movement', label: 'metric.movement', value: 'metric.stable', caption: 'metric.movementCaption' },
]
