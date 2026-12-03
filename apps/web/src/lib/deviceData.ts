import type {
  AlarmReason,
  DeviceComponent,
  DeviceEventItem,
  EventSeverity,
  EventSource,
  Overview,
  RangeKey,
  SafeOrigin,
  Telemetry,
} from './api/endpoints'
import { formatNumber } from './formatNumber'
import type { MessageKey, Translate } from './i18n'

// Display rules for the live dashboard data (tickets JB-019 to JB-021, decisions in JB-009).
// The API sends codes; this module turns them into the words on screen in the chosen language.

/** The event catalog (device-communication.md, section 3.1), in filter order. */
export const eventCodes = [
  'access.granted',
  'access.denied',
  'alarm.access_failed',
  'alarm.door_forced',
  'alarm.shock',
  'alarm.cleared',
  'door.opened',
  'door.closed',
  'device.offline',
  'device.online',
  'environment.temperature_high',
  'environment.humidity_high',
  'camera.upload_failed',
] as const

export type EventCode = (typeof eventCodes)[number]

const isEventCode = (code: string): code is EventCode => (eventCodes as readonly string[]).includes(code)

export function eventTitle(code: string, t: Translate): string {
  return isEventCode(code) ? t(`event.${code}` as MessageKey) : t('event.unknown', { code })
}

export const severities: readonly EventSeverity[] = ['info', 'warning', 'critical']
export const severityLabels: Record<EventSeverity, MessageKey> = {
  info: 'severity.info',
  warning: 'severity.warning',
  critical: 'severity.critical',
}

export const eventSources: readonly EventSource[] = ['esp32', 'esp32_cam', 'server']
export const sourceLabels: Record<EventSource, MessageKey> = {
  esp32: 'component.esp32Controller',
  esp32_cam: 'component.esp32Cam',
  server: 'eventSource.server',
}

export const reasons: readonly AlarmReason[] = ['door_forced', 'shock', 'access_failed']
export const reasonLabels: Record<AlarmReason, MessageKey> = {
  door_forced: 'reason.door_forced',
  shock: 'reason.shock',
  access_failed: 'reason.access_failed',
}

/** The detail line under an event title: its source and what the payload adds. */
export function eventDetail(event: DeviceEventItem, t: Translate): string {
  const parts = [t(sourceLabels[event.source])]
  if (event.payload?.method) parts.push(t(event.payload.method === 'rfid' ? 'event.method.rfid' : 'event.method.pin'))
  if (typeof event.payload?.peak_g === 'number') parts.push(t('event.peak', { g: formatNumber(event.payload.peak_g, 1, t) }))
  const old = oldSafeLabel(event.smart_safe, t)
  if (old) parts.push(old)
  return parts.join(' · ')
}

/**
 * "JB-SAFE-0001 (old safe)" for a row from a deregistered SmartSafe, otherwise null: rows of the
 * registered SmartSafe carry no label (JB-014 follow-up, decided 3 Dec 2026).
 */
export function oldSafeLabel(origin: SafeOrigin, t: Translate): string | null {
  return origin.deregistered ? t('origin.oldSafe', { id: origin.device_id }) : null
}

/** The device time when the board's clock was synced, otherwise the server's receive time. */
export const eventTime = (event: DeviceEventItem) => event.occurred_at ?? event.received_at

// References: the first 8 hex characters of the row UUID.

export const eventRef = (ref: string) => `EVT-${ref.toUpperCase()}`
export const evidenceRef = (ref: string) => `EV-${ref.toUpperCase()}`

/**
 * The hex part of what was typed in a reference search, such as "EVT-3f9a" → "3f9a".
 * Empty input is `''` (no filter); anything that is not 4 to 8 hex characters is `undefined`.
 */
export function parseRef(input: string): string | undefined {
  const value = input.trim().replace(/^(evt|ev)-?/i, '')
  if (value === '') return ''
  return /^[0-9a-f]{4,8}$/i.test(value) ? value.toLowerCase() : undefined
}

export const rangeOptions: { id: RangeKey; label: MessageKey }[] = [
  { id: '24h', label: 'dateRange.last24h' },
  { id: '7d', label: 'dateRange.last7d' },
  { id: '30d', label: 'dateRange.last30d' },
  { id: '90d', label: 'dateRange.last90d' },
]

export const isRange = (value: string | null): value is RangeKey =>
  rangeOptions.some((option) => option.id === value)

// Live status of the SmartSafe for the banner on Dashboard and Monitoring.

export type LiveState = 'loading' | 'not_registered' | 'not_connected' | 'offline' | 'stale' | 'online'

export function controllerOf(components: DeviceComponent[]) {
  return components.find((component) => component.kind === 'esp32')
}

export function liveState(overview: Overview | null): LiveState {
  if (!overview) return 'loading'
  if (!overview.smart_safe) return 'not_registered'
  const status = controllerOf(overview.components)?.status ?? 'not_connected'
  if (status === 'online') return !overview.telemetry || overview.telemetry.stale ? 'stale' : 'online'
  return status
}

/** True when the readings on screen are not current: Stale, Offline, or no reading at all. */
export function readingsAreOld(state: LiveState, telemetry: Telemetry | null) {
  return !telemetry || telemetry.stale || state === 'offline' || state === 'not_connected'
}
