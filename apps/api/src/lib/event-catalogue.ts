import type { EventSeverity } from '../generated/prisma/client'
import { validationError } from './errors'
import type { NotificationCategory } from './notification-catalogue'

// Every event code the API stores, with its severity, its Telegram category, the payload
// a board may send, and the message detail line (docs/system-design/device-communication.md,
// sections 3.1 and 9). Decided by the project owner on 30 Nov 2026 (ticket JB-004).
// Detail lines are plain English and never hold an RFID identifier or PIN digits.

/** Sent by the ESP32 Controller to `POST /api/v1/device/events`. */
export const DEVICE_EVENT_CODES = [
  'access.granted',
  'access.denied',
  'alarm.access_failed',
  'alarm.door_forced',
  'alarm.shock',
  'alarm.cleared',
  'door.opened',
  'door.closed',
] as const

/** Raised by the API itself; stored without a device event id. */
export const SERVER_EVENT_CODES = [
  'device.offline',
  'device.online',
  'environment.temperature_high',
  'environment.humidity_high',
  // No photo arrived within 60 s of a photo alarm (ticket JB-005).
  'camera.upload_failed',
] as const

export type DeviceEventCode = (typeof DEVICE_EVENT_CODES)[number]
export type ServerEventCode = (typeof SERVER_EVENT_CODES)[number]
export type EventCode = DeviceEventCode | ServerEventCode

type CatalogueEntry = { severity: EventSeverity; category: NotificationCategory | null }

export const EVENT_CATALOGUE: Record<EventCode, CatalogueEntry> = {
  'access.granted': { severity: 'info', category: null },
  // Only the third failed attempt notifies, as alarm.access_failed.
  'access.denied': { severity: 'warning', category: null },
  'alarm.access_failed': { severity: 'critical', category: 'access.denied' },
  'alarm.door_forced': { severity: 'critical', category: 'alarm.door_forced' },
  'alarm.shock': { severity: 'critical', category: 'motion.unexpected' },
  'alarm.cleared': { severity: 'info', category: null },
  'door.opened': { severity: 'info', category: 'door.state_changed' },
  'door.closed': { severity: 'info', category: 'door.state_changed' },
  'device.offline': { severity: 'warning', category: 'device.connectivity' },
  'device.online': { severity: 'warning', category: 'device.connectivity' },
  'environment.temperature_high': { severity: 'warning', category: 'environment.threshold' },
  'environment.humidity_high': { severity: 'warning', category: 'environment.threshold' },
  'camera.upload_failed': { severity: 'warning', category: 'camera.upload_failed' },
}

// Payload

export type AccessMethod = 'rfid' | 'pin'
export type EventPayload = { method?: AccessMethod; peak_g?: number }

type PayloadField = {
  key: keyof EventPayload
  required: boolean
  valid: (value: unknown) => boolean
  message: string
}

const method = (required: boolean): PayloadField => ({
  key: 'method',
  required,
  valid: (value) => value === 'rfid' || value === 'pin',
  message: 'Send rfid or pin.',
})

const peakG: PayloadField = {
  key: 'peak_g',
  required: false,
  valid: (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 16,
  message: 'Send a number from 0 to 16.',
}

const PAYLOAD_FIELDS: Record<DeviceEventCode, PayloadField[]> = {
  'access.granted': [],
  'access.denied': [method(true)],
  'alarm.access_failed': [method(false)],
  'alarm.door_forced': [],
  'alarm.shock': [peakG],
  'alarm.cleared': [method(false)],
  'door.opened': [],
  'door.closed': [],
}

/**
 * Checks that the payload is a JSON object and keeps only the fields the code allows, after
 * checking them. Anything else is dropped and never stored. Returns null when nothing is left.
 */
export function parseEventPayload(code: DeviceEventCode, payload: unknown): EventPayload | null {
  if (payload !== undefined && (typeof payload !== 'object' || payload === null || Array.isArray(payload))) {
    throw validationError({ payload: 'Send a JSON object.' })
  }
  const sent = payload as Record<string, unknown> | undefined
  const kept: Record<string, unknown> = {}
  const fields: Record<string, string> = {}
  for (const { key, required, valid, message } of PAYLOAD_FIELDS[code]) {
    const value = sent?.[key]
    if (value === undefined) {
      if (required) fields[`payload/${key}`] = message
    } else if (valid(value)) {
      kept[key] = value
    } else {
      fields[`payload/${key}`] = message
    }
  }
  if (Object.keys(fields).length > 0) throw validationError(fields)
  return Object.keys(kept).length > 0 ? (kept as EventPayload) : null
}

// Environment limits (device-communication.md, section 9). Starting values.

export const TEMPERATURE_LIMIT_C = 45
export const TEMPERATURE_REARM_C = 40
export const TEMPERATURE_READINGS = 2
export const HUMIDITY_LIMIT_PCT = 80
export const HUMIDITY_REARM_PCT = 75
export const HUMIDITY_DURATION_MS = 60 * 60 * 1000

// Detail lines

const METHOD_WORDS: Record<AccessMethod, string> = { pin: 'wrong PIN', rfid: 'wrong card' }

/** The detail line of a device event that notifies, or null. */
export function deviceEventDetail(code: DeviceEventCode, payload: EventPayload | null): string | null {
  switch (code) {
    case 'alarm.door_forced':
      return 'Door opened while the safe was locked.'
    case 'alarm.shock':
      return 'Shock detected while the safe was locked.'
    case 'alarm.access_failed':
      return `Alarm after 3 failed attempts.${payload?.method ? ` Last attempt: ${METHOD_WORDS[payload.method]}.` : ''}`
    case 'door.opened':
      return 'Door opened.'
    case 'door.closed':
      return 'Door closed.'
    default:
      return null
  }
}

export function connectivityDetail(boardName: string, state: 'offline' | 'online', offlineSeconds: number): string {
  return state === 'offline'
    ? `${boardName} went offline (no heartbeat for ${offlineSeconds} s).`
    : `${boardName} is back online.`
}

const reading = (value: number) => String(Math.round(value * 10) / 10)

export function temperatureDetail(temperatureC: number): string {
  return `Temperature ${reading(temperatureC)} °C, above ${TEMPERATURE_LIMIT_C} °C for ${TEMPERATURE_READINGS} readings.`
}

export function humidityDetail(humidityPct: number): string {
  return `Humidity ${reading(humidityPct)} % RH, above ${HUMIDITY_LIMIT_PCT} % for 1 hour.`
}

export function uploadFailedDetail(seconds: number): string {
  return `No photo arrived from the ESP32-CAM within ${seconds} s of the alarm.`
}
