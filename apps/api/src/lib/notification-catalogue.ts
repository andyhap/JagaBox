// Event categories that can be routed to Telegram, with the defaults from the Figma frame
// (docs/system-design/database.md, section 2.9). Which device events belong to each
// category is decided with the official alarm rules table.
export const NOTIFICATION_CATEGORIES = [
  { code: 'motion.unexpected', label: 'Unexpected movement', defaultTelegram: true },
  { code: 'access.denied', label: 'RFID access denied', defaultTelegram: true },
  { code: 'door.state_changed', label: 'Door state changed', defaultTelegram: false },
  { code: 'environment.threshold', label: 'Temperature / humidity alert', defaultTelegram: true },
  { code: 'device.connectivity', label: 'Device offline / reconnected', defaultTelegram: true },
  { code: 'camera.upload_failed', label: 'Camera upload failed', defaultTelegram: false },
] as const

export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]['code']

// The category of a test message. It is not routable.
export const TEST_CATEGORY = 'test'

const byCode = new Map<string, (typeof NOTIFICATION_CATEGORIES)[number]>(
  NOTIFICATION_CATEGORIES.map((category) => [category.code, category]),
)

export function isNotificationCategory(value: string): value is NotificationCategory {
  return byCode.has(value)
}

export function categoryLabel(code: string): string {
  return byCode.get(code)?.label ?? code
}

export function defaultTelegramRoute(code: NotificationCategory): boolean {
  return byCode.get(code)?.defaultTelegram ?? false
}
