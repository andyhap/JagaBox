// Sample event log copied from the Alerts & Events design reference.
// These rows do not come from a device or the API. Event types and severities
// are illustrative UI categories, not the final event catalogue or alarm rules.
// The reference repeats the last "RFID access denied" row with an identical
// timestamp; it is treated as a design duplicate and listed once.

export type EventSeverity = 'success' | 'info' | 'warning' | 'critical'

export type EventType = 'access' | 'lock' | 'door' | 'movement' | 'camera' | 'environment'

export type DemoLogEvent = {
  id: string
  title: string
  description: string
  source: string
  type: EventType
  severity: EventSeverity
  // ISO 8601 with explicit offset; displayed in WIB (Asia/Jakarta).
  occurredAt: string
  // Whether the sample row references a photo. No evidence viewer exists yet.
  hasEvidence: boolean
}

export const severityLabels: Record<EventSeverity, string> = {
  success: 'Success',
  info: 'Info',
  warning: 'Warning',
  critical: 'Critical',
}

export const eventTypeLabels: Record<EventType, string> = {
  access: 'Access',
  lock: 'Lock command',
  door: 'Door',
  movement: 'Movement',
  camera: 'Camera',
  environment: 'Environment',
}

export const demoLogEvents: DemoLogEvent[] = [
  {
    id: 'sample-01',
    title: 'RFID access granted',
    description: 'Authorized credential accepted by access controller.',
    source: 'RFID reader',
    type: 'access',
    severity: 'success',
    occurredAt: '2026-10-14T21:14:09+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-02',
    title: 'Solenoid unlock command sent',
    description: 'Unlock command issued after valid access.',
    source: 'ESP32 controller',
    type: 'lock',
    severity: 'info',
    occurredAt: '2026-10-14T21:14:12+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-03',
    title: 'Door opened',
    description: 'Reed switch state changed to open.',
    source: 'Reed switch',
    type: 'door',
    severity: 'warning',
    occurredAt: '2026-10-14T21:15:02+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-04',
    title: 'Door closed',
    description: 'Reed switch state changed to closed.',
    source: 'Reed switch',
    type: 'door',
    severity: 'success',
    occurredAt: '2026-10-14T21:16:41+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-05',
    title: 'Unexpected movement detected',
    description: 'MPU6050 reported movement matching a configured alert rule.',
    source: 'MPU6050',
    type: 'movement',
    severity: 'critical',
    occurredAt: '2026-10-15T08:42:12+07:00',
    hasEvidence: true,
  },
  {
    id: 'sample-06',
    title: 'Camera evidence uploaded',
    description: 'Photo record associated with a sample security event.',
    source: 'ESP32-CAM',
    type: 'camera',
    severity: 'info',
    occurredAt: '2026-10-15T08:42:16+07:00',
    hasEvidence: true,
  },
  {
    id: 'sample-07',
    title: 'Temperature alert triggered',
    description: 'SHT31 reading matched a configured alert rule.',
    source: 'SHT31',
    type: 'environment',
    severity: 'warning',
    occurredAt: '2026-10-15T09:12:05+07:00',
    hasEvidence: false,
  },
  {
    id: 'sample-08',
    title: 'RFID access denied',
    description: 'Presented credential was not authorized for access.',
    source: 'RFID reader',
    type: 'access',
    severity: 'warning',
    occurredAt: '2026-10-15T10:28:42+07:00',
    hasEvidence: false,
  },
]
