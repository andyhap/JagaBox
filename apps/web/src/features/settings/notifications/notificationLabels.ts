import type { DeliveryStatus, TelegramSettings } from '../../../lib/api/endpoints'
import type { Language, MessageKey, Translate } from '../../../lib/i18n'

// Display text for the codes the notification API returns
// (docs/system-design/api-contracts.md, section 7). The trigger rules are fixed by the
// project team and shown for context only; they are never sent to or read from the API.

type CategoryText = { label: string; triggerRule: string }

const categories: Record<string, { label: MessageKey; triggerRule?: MessageKey }> = {
  'alarm.door_forced': { label: 'notifications.category.alarmDoorForced', triggerRule: 'notifications.rule.alarm' },
  'motion.unexpected': { label: 'notifications.category.motionUnexpected', triggerRule: 'notifications.rule.motion' },
  'access.denied': { label: 'notifications.category.accessDenied', triggerRule: 'notifications.rule.access' },
  'door.state_changed': { label: 'notifications.category.doorStateChanged', triggerRule: 'notifications.rule.door' },
  'environment.threshold': {
    label: 'notifications.category.environmentThreshold',
    triggerRule: 'notifications.rule.environment',
  },
  'device.connectivity': {
    label: 'notifications.category.deviceConnectivity',
    triggerRule: 'notifications.rule.connectivity',
  },
  'camera.upload_failed': {
    label: 'notifications.category.cameraUploadFailed',
    triggerRule: 'notifications.rule.camera',
  },
  test: { label: 'notifications.category.test' },
}

export function categoryText(code: string, t: Translate): CategoryText {
  const known = categories[code]
  if (!known) return { label: code, triggerRule: '' }
  return { label: t(known.label), triggerRule: known.triggerRule ? t(known.triggerRule) : '' }
}

const deliveryStatusKeys: Record<DeliveryStatus, MessageKey> = {
  pending: 'notifications.status.pending',
  delivered: 'notifications.status.delivered',
  failed: 'notifications.status.failed',
}

export function deliveryStatusLabel(status: DeliveryStatus, t: Translate): string {
  return t(deliveryStatusKeys[status])
}

const failureReasons: Record<string, MessageKey> = {
  timeout: 'notifications.reason.timeout',
  network_error: 'notifications.reason.networkError',
  rate_limited: 'notifications.reason.rateLimited',
  provider_error: 'notifications.reason.providerError',
  token_invalid: 'notifications.reason.tokenInvalid',
  chat_not_found: 'notifications.reason.chatNotFound',
  bot_forbidden: 'notifications.reason.botForbidden',
  bad_request: 'notifications.reason.badRequest',
  telegram_disabled: 'notifications.reason.telegramDisabled',
  not_configured: 'notifications.reason.notConfigured',
  token_unreadable: 'notifications.reason.tokenUnreadable',
}

export function failureReason(code: string | null, t: Translate): string | undefined {
  if (!code) return undefined
  return t(failureReasons[code] ?? 'notifications.reason.unknown')
}

export type ConfigState = { label: string; tone: 'neutral' | 'active' | 'warning' }

export function configState(telegram: TelegramSettings, t: Translate): ConfigState {
  if (!telegram.configured) return { label: t('notifications.config.notConfigured'), tone: 'neutral' }
  if (!telegram.token_readable) return { label: t('notifications.config.tokenNeeded'), tone: 'warning' }
  return telegram.enabled
    ? { label: t('notifications.config.active'), tone: 'active' }
    : { label: t('notifications.config.paused'), tone: 'neutral' }
}

const WIB = 'Asia/Jakarta'
const wibTime = new Intl.DateTimeFormat('en-GB', { timeZone: WIB, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

const wibDays: Record<Language, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-GB', { timeZone: WIB, day: 'numeric', month: 'short' }),
  id: new Intl.DateTimeFormat('id-ID', { timeZone: WIB, day: 'numeric', month: 'short' }),
}

/** "14:32" within the last day, otherwise "6 Nov 14:32" with the month in the chosen language, in WIB. */
export function shortDeliveryTime(iso: string, now: number, language: Language = 'en'): string {
  const date = new Date(iso)
  const time = wibTime.format(date)
  return now - date.getTime() < 24 * 60 * 60 * 1000 ? time : `${wibDays[language].format(date)} ${time}`
}
