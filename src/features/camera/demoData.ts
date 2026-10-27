// Sample evidence records copied from the Camera & Evidence design reference.
// They are not photos or metadata from the ESP32-CAM or the API: upload protocol,
// storage provider, retention, and access rules are still TBD. Thumbnails are
// drawn illustrations, never real captures.

export type UploadStatus = 'uploaded' | 'pending' | 'failed'

export type EvidenceTrigger = 'movement' | 'door' | 'access' | 'camera'

// Which illustrative sample frame to draw for the card.
export type SampleScene = 'motion' | 'door' | 'access'

export type DemoEvidence = {
  id: string
  title: string
  summary: string
  capturedAt: string
  trigger: EvidenceTrigger
  status: UploadStatus
  device: string
  scene: SampleScene
  // Sample reference to the related event, if the record has one. `logEventId`
  // points at a row in the sample event log when that row exists there.
  relatedEvent: { label: string; logEventId?: string } | null
  storageKey: string | null
}

export const uploadStatusLabels: Record<UploadStatus, string> = {
  uploaded: 'Uploaded',
  pending: 'Pending',
  failed: 'Failed',
}

export const triggerLabels: Record<EvidenceTrigger, string> = {
  movement: 'MPU6050 movement',
  door: 'Reed switch change',
  access: 'RFID access attempt',
  camera: 'Camera system',
}

export const demoEvidence: DemoEvidence[] = [
  {
    id: 'EV-0268',
    title: 'Unexpected movement detected',
    summary: 'Motion detected',
    capturedAt: '2026-10-15T08:42:12+07:00',
    trigger: 'movement',
    status: 'uploaded',
    device: 'ESP32-CAM · CAM-01',
    scene: 'motion',
    relatedEvent: { label: 'Unexpected movement', logEventId: 'sample-05' },
    storageKey: 'smartsafe-01/…/EV-0268.jpg',
  },
  {
    id: 'EV-0269',
    title: 'Door opened',
    summary: 'Reed switch changed',
    capturedAt: '2026-10-15T08:43:02+07:00',
    trigger: 'door',
    status: 'uploaded',
    device: 'ESP32-CAM · CAM-01',
    scene: 'door',
    relatedEvent: { label: 'Door opened' },
    storageKey: 'smartsafe-01/…/EV-0269.jpg',
  },
  {
    id: 'EV-0270',
    title: 'Access attempt denied',
    summary: 'RFID access denied',
    capturedAt: '2026-10-15T10:28:42+07:00',
    trigger: 'access',
    status: 'pending',
    device: 'ESP32-CAM · CAM-01',
    scene: 'access',
    relatedEvent: { label: 'RFID access denied', logEventId: 'sample-08' },
    storageKey: null,
  },
  {
    id: 'EV-0265',
    title: 'Door closed',
    summary: 'Reed switch changed',
    capturedAt: '2026-10-14T21:16:41+07:00',
    trigger: 'door',
    status: 'uploaded',
    device: 'ESP32-CAM · CAM-01',
    scene: 'door',
    relatedEvent: { label: 'Door closed', logEventId: 'sample-04' },
    storageKey: 'smartsafe-01/…/EV-0265.jpg',
  },
  {
    id: 'EV-0262',
    title: 'Movement near safe',
    summary: 'Motion warning',
    capturedAt: '2026-10-14T20:05:14+07:00',
    trigger: 'movement',
    status: 'uploaded',
    device: 'ESP32-CAM · CAM-01',
    scene: 'motion',
    relatedEvent: { label: 'Motion warning' },
    storageKey: 'smartsafe-01/…/EV-0262.jpg',
  },
  {
    id: 'EV-0257',
    title: 'Camera upload interrupted',
    summary: 'Upload failed',
    capturedAt: '2026-10-14T18:12:08+07:00',
    trigger: 'camera',
    status: 'failed',
    device: 'ESP32-CAM · CAM-01',
    scene: 'access',
    relatedEvent: null,
    storageKey: null,
  },
]
