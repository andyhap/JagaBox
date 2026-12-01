import type { MessageKey } from '../../lib/i18n'

// Sample event log copied from the Alerts & Events design reference.
// These rows do not come from a device or the API. Event types and severities
// are illustrative UI categories, not the final event catalogue or alarm rules.
// The reference repeats the last "RFID access denied" row with an identical
// timestamp; it is treated as a design duplicate and listed once.
// Texts are message keys and sources are codes, so the log shows in the chosen
// language while the filters compare codes.

export type EventSeverity = 'success' | 'info' | 'warning' | 'critical'

export type EventType = 'access' | 'lock' | 'door' | 'movement' | 'camera' | 'environment'

export type EventSource = 'rfid' | 'esp32' | 'reed' | 'mpu6050' | 'esp32cam' | 'sht31'

export type DemoLogEvent = {
  id: string
  title: MessageKey
  description: MessageKey
  source: EventSource
  type: EventType
  severity: EventSeverity
  // ISO 8601 with explicit offset; displayed in WIB (Asia/Jakarta).
  occurredAt: string
  // Whether the sample row references a photo. No evidence viewer exists yet.
  hasEvidence: boolean
}

export const severityLabels: Record<EventSeverity, MessageKey> = {
  success: 'severity.success',
  info: 'severity.info',
  warning: 'severity.warning',
  critical: 'severity.critical',
}

export const eventTypeLabels: Record<EventType, MessageKey> = {
  access: 'eventType.access',
  lock: 'eventType.lock',
  door: 'eventType.door',
  movement: 'eventType.movement',
  camera: 'eventType.camera',
  environment: 'eventType.environment',
}

export const sourceLabels: Record<EventSource, MessageKey> = {
  rfid: 'component.rfidReader',
  esp32: 'component.esp32Controller',
  reed: 'component.reedSwitch',
  mpu6050: 'component.mpu6050',
  esp32cam: 'component.esp32Cam',
  sht31: 'component.sht31',
}

export const demoLogEvents: DemoLogEvent[] = [
  {
    id: 'sample-01',
    title: 'sample.accessGranted',
    description: 'sample.accessGrantedText',
    source: 'rfid',
    type: 'access',
    severity: 'success',
    occurredAt: '2026-10-14T21:14:09+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-02',
    title: 'sample.unlockSent',
    description: 'sample.unlockSentText',
    source: 'esp32',
    type: 'lock',
    severity: 'info',
    occurredAt: '2026-10-14T21:14:12+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-03',
    title: 'sample.doorOpened',
    description: 'sample.doorOpenedText',
    source: 'reed',
    type: 'door',
    severity: 'warning',
    occurredAt: '2026-10-14T21:15:02+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-04',
    title: 'sample.doorClosed',
    description: 'sample.doorClosedText',
    source: 'reed',
    type: 'door',
    severity: 'success',
    occurredAt: '2026-10-14T21:16:41+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-05',
    title: 'sample.movementDetected',
    description: 'sample.movementDetectedText',
    source: 'mpu6050',
    type: 'movement',
    severity: 'critical',
    occurredAt: '2026-10-15T08:42:12+07:00',
    hasEvidence: true,
  },
  {
    id: 'sample-06',
    title: 'sample.evidenceUploaded',
    description: 'sample.evidenceUploadedText',
    source: 'esp32cam',
    type: 'camera',
    severity: 'info',
    occurredAt: '2026-10-15T08:42:16+07:00',
    hasEvidence: true,
  },
  {
    id: 'sample-07',
    title: 'sample.temperatureAlert',
    description: 'sample.temperatureAlertText',
    source: 'sht31',
    type: 'environment',
    severity: 'warning',
    occurredAt: '2026-10-15T09:12:05+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-08',
    title: 'sample.accessDenied',
    description: 'sample.accessDeniedText',
    source: 'rfid',
    type: 'access',
    severity: 'warning',
    occurredAt: '2026-10-15T10:28:42+07:00',
    hasEvidence: false,
  },
]
