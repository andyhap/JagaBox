/*
 * Illustrative values from the Settings / Notifications Figma frame
 * (docs/design/handoffs/settings-notifications-design-handoff.md). Nothing here is a
 * real delivery or a saved setting: the notification API is still a proposal
 * (docs/system-design/api-contracts.md, section 7).
 */

export type DeliveryStatus = 'delivered' | 'failed'

export type SampleDelivery = {
  id: string
  time: string
  event: string
  status: DeliveryStatus
}

export type SampleRoute = {
  id: string
  category: string
  // Fixed by the project team; shown for context and never editable here.
  triggerRule: string
  telegram: boolean
}

export const sampleSummary = { sent: 24, delivered: 24, failed: 0 }

export const sampleDeliveries: SampleDelivery[] = [
  { id: 'd1', time: '14:32', event: 'Unexpected movement detected', status: 'delivered' },
  { id: 'd2', time: '13:17', event: 'RFID access denied', status: 'delivered' },
  { id: 'd3', time: '10:04', event: 'Door state changed', status: 'delivered' },
  { id: 'd4', time: '08:41', event: 'Camera evidence uploaded', status: 'delivered' },
]

export type SampleHistoryEntry = {
  id: string
  sentAt: string
  event: string
  status: DeliveryStatus
  // A short, safe reason only; raw Telegram errors can contain the Bot Token.
  failureReason?: string
}

// Older records behind "View full history". The four newest match the card above.
export const sampleHistory: SampleHistoryEntry[] = [
  { id: 'h1', sentAt: '2026-10-15T14:32:08+07:00', event: 'Unexpected movement detected', status: 'delivered' },
  { id: 'h2', sentAt: '2026-10-15T13:17:41+07:00', event: 'RFID access denied', status: 'delivered' },
  { id: 'h3', sentAt: '2026-10-15T10:04:15+07:00', event: 'Door state changed', status: 'delivered' },
  { id: 'h4', sentAt: '2026-10-15T08:41:52+07:00', event: 'Camera evidence uploaded', status: 'delivered' },
  { id: 'h5', sentAt: '2026-10-14T22:15:30+07:00', event: 'Device reconnected', status: 'delivered' },
  {
    id: 'h6',
    sentAt: '2026-10-14T21:58:02+07:00',
    event: 'Device offline',
    status: 'failed',
    failureReason: 'Telegram did not respond in time',
  },
  { id: 'h7', sentAt: '2026-10-14T16:20:47+07:00', event: 'Temperature / humidity alert', status: 'delivered' },
  { id: 'h8', sentAt: '2026-10-13T19:46:11+07:00', event: 'RFID access denied', status: 'delivered' },
  {
    id: 'h9',
    sentAt: '2026-10-13T09:12:36+07:00',
    event: 'Unexpected movement detected',
    status: 'failed',
    failureReason: 'Rejected by Telegram',
  },
  { id: 'h10', sentAt: '2026-10-12T07:55:19+07:00', event: 'Unexpected movement detected', status: 'delivered' },
]

export const deliveryStatusLabels: Record<DeliveryStatus, string> = {
  delivered: 'Delivered',
  failed: 'Failed',
}

export const sampleRoutes: SampleRoute[] = [
  { id: 'movement', category: 'Unexpected movement', triggerRule: 'Fixed MPU6050 alarm rule', telegram: true },
  { id: 'rfid-denied', category: 'RFID access denied', triggerRule: 'Fixed access policy', telegram: true },
  { id: 'door', category: 'Door state changed', triggerRule: 'Reed switch state change', telegram: false },
  { id: 'climate', category: 'Temperature / humidity alert', triggerRule: 'Fixed SHT31 threshold', telegram: true },
  { id: 'heartbeat', category: 'Device offline / reconnected', triggerRule: 'Heartbeat timeout', telegram: true },
  { id: 'camera-upload', category: 'Camera upload failed', triggerRule: 'Upload status event', telegram: false },
]

// Shown instead of a result, because no request can reach a notification backend yet.
export const BACKEND_NOT_CONNECTED =
  'Telegram notifications are not connected to the SmartSafe backend yet.'
