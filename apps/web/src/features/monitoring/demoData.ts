import { formatNumber } from '../../lib/formatNumber'
import type { MessageKey, Translate } from '../../lib/i18n'

// Static placeholders copied from the Monitoring design reference.
// None of these values come from a device or the API: no telemetry, heartbeat,
// history query, or actuator feedback exists yet. Do not treat them as live data
// or as alarm thresholds. Texts are message keys, shown in the chosen language.

export type TrendSeries = {
  id: 'temperature' | 'humidity'
  label: MessageKey
  unit: string
  // Ten evenly spaced illustrative samples across the last 24 hours.
  values: number[]
  // Number formats follow the chosen language (27.4 or 27,4).
  formatValue: (value: number, t: Translate) => string
  formatRange: (value: number, t: Translate) => string
  // Vertical band (0–1 of the plot height) the series occupies, matching the reference.
  band: [top: number, bottom: number]
}

export type HealthState = 'unknown'

export type DemoDeviceHealth = {
  id: string
  name: MessageKey
  detail: MessageKey
  state: HealthState
}

export type ReadingState = 'normal' | 'unknown'

export type DemoReading = {
  id: string
  sensor: MessageKey
  detail: MessageKey
  // A word such as "Closed", or a reading shown with `digits` decimals in the chosen language.
  value: MessageKey | number
  digits?: number
  unit?: string
  state: ReadingState
  // ISO time in the design reference; MonitoringPage moves it to the last few days.
  updatedAt: string
}

export type DemoActuator = {
  id: string
  initial: string
  name: MessageKey
  detail: MessageKey
  status: MessageKey
}

export const demoTrends: TrendSeries[] = [
  {
    id: 'temperature',
    label: 'metric.temperature',
    unit: '°C',
    values: [25.2, 24.1, 26.6, 25.7, 27.5, 24.8, 26.0, 28.6, 26.9, 27.4],
    formatValue: (value, t) => `${formatNumber(value, 1, t)} °C`,
    formatRange: (value, t) => `${formatNumber(value, 1, t)}°`,
    band: [0.16, 0.45],
  },
  {
    id: 'humidity',
    label: 'metric.humidity',
    unit: '%',
    values: [48, 52.6, 50.2, 59.1, 56.9, 62.8, 59.7, 64, 61.5, 58],
    formatValue: (value, t) => `${formatNumber(value, 0, t)}%`,
    formatRange: (value, t) => `${formatNumber(value, 0, t)}%`,
    band: [0.27, 0.61],
  },
]

export const demoDeviceHealth: DemoDeviceHealth[] = [
  { id: 'esp32', name: 'component.esp32Controller', detail: 'monitoring.health.esp32Detail', state: 'unknown' },
  { id: 'esp32-cam', name: 'component.esp32Cam', detail: 'monitoring.health.camDetail', state: 'unknown' },
]

export const demoReadings: DemoReading[] = [
  {
    id: 'sht31-temperature',
    sensor: 'monitoring.readings.sht31Temperature',
    detail: 'monitoring.readings.ambient',
    value: 27.4,
    digits: 1,
    unit: '°C',
    state: 'normal',
    updatedAt: '2026-10-15T18:42:10+07:00',
  },
  {
    id: 'sht31-humidity',
    sensor: 'monitoring.readings.sht31Humidity',
    detail: 'monitoring.readings.relativeHumidity',
    value: 58,
    unit: '%',
    state: 'normal',
    updatedAt: '2026-10-15T18:42:10+07:00',
  },
  {
    id: 'reed',
    sensor: 'component.reedSwitch',
    detail: 'monitoring.readings.doorOpenClosed',
    value: 'metric.closed',
    state: 'unknown',
    updatedAt: '2026-10-15T18:41:58+07:00',
  },
  {
    id: 'mpu6050',
    sensor: 'component.mpu6050',
    detail: 'component.motion',
    value: 'metric.stable',
    state: 'unknown',
    updatedAt: '2026-10-15T18:41:55+07:00',
  },
]

export const demoActuators: DemoActuator[] = [
  {
    id: 'solenoid',
    initial: 'L',
    name: 'component.solenoidLock',
    detail: 'monitoring.actuators.lockDetail',
    status: 'state.unknown',
  },
  {
    id: 'buzzer',
    initial: 'B',
    name: 'component.buzzer',
    detail: 'monitoring.actuators.buzzerDetail',
    status: 'monitoring.actuators.idle',
  },
  {
    id: 'led',
    initial: 'R',
    name: 'component.ledRgb',
    detail: 'monitoring.actuators.ledDetail',
    status: 'monitoring.actuators.configured',
  },
  {
    id: 'tft',
    initial: 'T',
    name: 'component.tftDisplay',
    detail: 'monitoring.actuators.tftDetail',
    status: 'state.unknown',
  },
]
