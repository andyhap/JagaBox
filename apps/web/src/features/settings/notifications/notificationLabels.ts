import type { DeliveryStatus, TelegramSettings } from '../../../lib/api/endpoints'

// Display text for the codes the notification API returns
// (docs/system-design/api-contracts.md, section 7). The trigger rules are fixed by the
// project team and shown for context only; they are never sent to or read from the API.

type CategoryText = { label: string; triggerRule: string }

const categories: Record<string, CategoryText> = {
  'alarm.door_forced': { label: 'Safe forced open', triggerRule: 'Fixed alarm rule' },
  'motion.unexpected': { label: 'Unexpected movement', triggerRule: 'Fixed MPU6050 alarm rule' },
  'access.denied': { label: 'Access denied (3 failed attempts)', triggerRule: 'Fixed access policy' },
  'door.state_changed': { label: 'Door state changed', triggerRule: 'Reed switch state change' },
  'environment.threshold': { label: 'Temperature / humidity alert', triggerRule: 'Fixed SHT31 threshold' },
  'device.connectivity': { label: 'Device offline / reconnected', triggerRule: 'Heartbeat timeout' },
  'camera.upload_failed': { label: 'Camera upload failed', triggerRule: 'Upload status event' },
  test: { label: 'Test message', triggerRule: '' },
}

export function categoryText(code: string): CategoryText {
  return categories[code] ?? { label: code, triggerRule: '' }
}

export const deliveryStatusLabels: Record<DeliveryStatus, string> = {
  pending: 'Sending',
  delivered: 'Delivered',
  failed: 'Failed',
}

const failureReasons: Record<string, string> = {
  timeout: 'Telegram did not respond in time',
  network_error: 'Telegram could not be reached',
  rate_limited: 'Telegram asked SmartSafe to slow down',
  provider_error: 'Telegram had a temporary problem',
  token_invalid: 'Telegram rejected the bot token',
  chat_not_found: 'The group chat ID was not found',
  bot_forbidden: 'The bot is not a member of the group',
  bad_request: 'Telegram rejected the message',
  telegram_disabled: 'Telegram delivery was turned off',
  not_configured: 'Telegram was not configured',
  token_unreadable: 'The bot token must be entered again',
}

export function failureReason(code: string | null): string | undefined {
  if (!code) return undefined
  return failureReasons[code] ?? 'Delivery failed'
}

export type ConfigState = { label: string; tone: 'neutral' | 'active' | 'warning' }

export function configState(telegram: TelegramSettings): ConfigState {
  if (!telegram.configured) return { label: 'Not configured', tone: 'neutral' }
  if (!telegram.token_readable) return { label: 'Token needed', tone: 'warning' }
  return telegram.enabled ? { label: 'Active', tone: 'active' } : { label: 'Paused', tone: 'neutral' }
}

const wibTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const wibDay = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short' })

/** "14:32" within the last day, otherwise "6 Nov 14:32", in WIB. */
export function shortDeliveryTime(iso: string, now: number): string {
  const date = new Date(iso)
  const time = wibTime.format(date)
  return now - date.getTime() < 24 * 60 * 60 * 1000 ? time : `${wibDay.format(date)} ${time}`
}
