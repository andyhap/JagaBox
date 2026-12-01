import type { MessageKey } from '../../lib/i18n'

// Sample evidence records copied from the Camera & Evidence design reference.
// They are not photos or metadata from the ESP32-CAM or the API: upload protocol,
// storage provider, retention, and access rules are still TBD. Thumbnails are
// drawn illustrations, never real captures. Texts are message keys, shown in the
// chosen language; the ID, device, and storage key are not translated.

export type UploadStatus = 'uploaded' | 'pending' | 'failed'

export type EvidenceTrigger = 'movement' | 'door' | 'access' | 'camera'

// Which illustrative sample frame to draw for the card.
export type SampleScene = 'motion' | 'door' | 'access'

export type DemoEvidence = {
  id: string
  title: MessageKey
  summary: MessageKey
  capturedAt: string
  trigger: EvidenceTrigger
  status: UploadStatus
  device: string
  scene: SampleScene
  // Sample reference to the related event, if the record has one. `logEventId`
  // points at a row in the sample event log when that row exists there.
  relatedEvent: { label: MessageKey; logEventId?: string } | null
  storageKey: string | null
}

export const uploadStatusLabels: Record<UploadStatus, MessageKey> = {
  uploaded: 'uploadStatus.uploaded',
  pending: 'uploadStatus.pending',
  failed: 'uploadStatus.failed',
}

export const triggerLabels: Record<EvidenceTrigger, MessageKey> = {
  movement: 'trigger.movement',
  door: 'trigger.door',
  access: 'trigger.access',
  camera: 'trigger.camera',
}

export const demoEvidence: DemoEvidence[] = [
  {
    id: 'EV-0268',
    title: 'sample.movementDetected',
    summary: 'sample.motionDetected',
    capturedAt: '2026-10-15T08:42:12+07:00',
    trigger: 'movement',
    status: 'uploaded',
    device: 'ESP32-CAM · CAM-01',
    scene: 'motion',
    relatedEvent: { label: 'sample.unexpectedMovement', logEventId: 'sample-05' },
    storageKey: 'smartsafe-01/…/EV-0268.jpg',
  },
  {
    id: 'EV-0269',
    title: 'sample.doorOpened',
    summary: 'sample.reedChanged',
    capturedAt: '2026-10-15T08:43:02+07:00',
    trigger: 'door',
    status: 'uploaded',
    device: 'ESP32-CAM · CAM-01',
    scene: 'door',
    relatedEvent: { label: 'sample.doorOpened' },
    storageKey: 'smartsafe-01/…/EV-0269.jpg',
  },
  {
    id: 'EV-0270',
    title: 'sample.accessAttemptDenied',
    summary: 'sample.accessDenied',
    capturedAt: '2026-10-15T10:28:42+07:00',
    trigger: 'access',
    status: 'pending',
    device: 'ESP32-CAM · CAM-01',
    scene: 'access',
    relatedEvent: { label: 'sample.accessDenied', logEventId: 'sample-08' },
    storageKey: null,
  },
  {
    id: 'EV-0265',
    title: 'sample.doorClosed',
    summary: 'sample.reedChanged',
    capturedAt: '2026-10-14T21:16:41+07:00',
    trigger: 'door',
    status: 'uploaded',
    device: 'ESP32-CAM · CAM-01',
    scene: 'door',
    relatedEvent: { label: 'sample.doorClosed', logEventId: 'sample-04' },
    storageKey: 'smartsafe-01/…/EV-0265.jpg',
  },
  {
    id: 'EV-0262',
    title: 'sample.movementNearSafe',
    summary: 'sample.motionWarning',
    capturedAt: '2026-10-14T20:05:14+07:00',
    trigger: 'movement',
    status: 'uploaded',
    device: 'ESP32-CAM · CAM-01',
    scene: 'motion',
    relatedEvent: { label: 'sample.motionWarning' },
    storageKey: 'smartsafe-01/…/EV-0262.jpg',
  },
  {
    id: 'EV-0257',
    title: 'sample.uploadInterrupted',
    summary: 'sample.uploadFailed',
    capturedAt: '2026-10-14T18:12:08+07:00',
    trigger: 'camera',
    status: 'failed',
    device: 'ESP32-CAM · CAM-01',
    scene: 'access',
    relatedEvent: null,
    storageKey: null,
  },
]
