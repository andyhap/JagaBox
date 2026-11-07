// Static placeholders copied from the Monitoring design reference.
// None of these values come from a device or the API: no telemetry, heartbeat,
// history query, or actuator feedback exists yet. Do not treat them as live data
// or as alarm thresholds.

export type TrendSeries = {
  id: 'temperature' | 'humidity'
  label: string
  unit: string
  // Ten evenly spaced illustrative samples across the last 24 hours.
  values: number[]
  formatValue: (value: number) => string
  formatRange: (value: number) => string
  // Vertical band (0–1 of the plot height) the series occupies, matching the reference.
  band: [top: number, bottom: number]
}

export type HealthState = 'unknown'

export type DemoDeviceHealth = {
  id: string
  name: string
  detail: string
  state: HealthState
}

export type ReadingState = 'normal' | 'unknown'

export type DemoReading = {
  id: string
  sensor: string
  detail: string
  value: string
  unit?: string
  state: ReadingState
  // ISO time in the design reference; MonitoringPage moves it to the last few days.
  updatedAt: string
}

export type DemoActuator = {
  id: string
  initial: string
  name: string
  detail: string
  status: string
}

export const demoTrends: TrendSeries[] = [
  {
    id: 'temperature',
    label: 'Temperature',
    unit: '°C',
    values: [25.2, 24.1, 26.6, 25.7, 27.5, 24.8, 26.0, 28.6, 26.9, 27.4],
    formatValue: (value) => `${value.toFixed(1)} °C`,
    formatRange: (value) => `${value.toFixed(1)}°`,
    band: [0.16, 0.45],
  },
  {
    id: 'humidity',
    label: 'Humidity',
    unit: '%',
    values: [48, 52.6, 50.2, 59.1, 56.9, 62.8, 59.7, 64, 61.5, 58],
    formatValue: (value) => `${Math.round(value)}%`,
    formatRange: (value) => `${Math.round(value)}%`,
    band: [0.27, 0.61],
  },
]

export const demoDeviceHealth: DemoDeviceHealth[] = [
  { id: 'esp32', name: 'ESP32 controller', detail: 'Wi-Fi / heartbeat', state: 'unknown' },
  { id: 'esp32-cam', name: 'ESP32-CAM', detail: 'Camera link / upload', state: 'unknown' },
]

export const demoReadings: DemoReading[] = [
  {
    id: 'sht31-temperature',
    sensor: 'SHT31 · Temperature',
    detail: 'Ambient temperature',
    value: '27.4',
    unit: '°C',
    state: 'normal',
    updatedAt: '2026-10-15T18:42:10+07:00',
  },
  {
    id: 'sht31-humidity',
    sensor: 'SHT31 · Humidity',
    detail: 'Relative humidity',
    value: '58',
    unit: '%',
    state: 'normal',
    updatedAt: '2026-10-15T18:42:10+07:00',
  },
  {
    id: 'reed',
    sensor: 'Reed switch',
    detail: 'Door open / closed',
    value: 'Closed',
    state: 'unknown',
    updatedAt: '2026-10-15T18:41:58+07:00',
  },
  {
    id: 'mpu6050',
    sensor: 'MPU6050',
    detail: 'Motion / shock',
    value: 'Stable',
    state: 'unknown',
    updatedAt: '2026-10-15T18:41:55+07:00',
  },
]

export const demoActuators: DemoActuator[] = [
  { id: 'solenoid', initial: 'L', name: 'Solenoid lock', detail: 'Lock command / feedback not verified', status: 'Unknown' },
  { id: 'buzzer', initial: 'B', name: 'Buzzer', detail: 'Local alarm output · sample', status: 'Idle' },
  { id: 'led', initial: 'R', name: 'LED RGB', detail: 'Indicator output · sample', status: 'Configured' },
  { id: 'tft', initial: 'T', name: 'TFT display', detail: 'Display health feedback unavailable', status: 'Unknown' },
]
