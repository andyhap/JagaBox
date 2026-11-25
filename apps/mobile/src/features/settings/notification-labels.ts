import type { Language, MessageKey } from "@/lib/i18n";

import type { DeliveryStatus } from "./notifications-service";

// Display text for the codes the delivery-history route returns
// (docs/system-design/api-contracts.md, section 7.3). Mirrors the web's
// apps/web/src/features/settings/notifications/notificationLabels.ts.

const CATEGORY_KEYS: Record<string, MessageKey> = {
  "alarm.door_forced": "notifications.category.alarmDoorForced",
  "motion.unexpected": "notifications.category.motionUnexpected",
  "access.denied": "notifications.category.accessDenied",
  "door.state_changed": "notifications.category.doorStateChanged",
  "environment.threshold": "notifications.category.environmentThreshold",
  "device.connectivity": "notifications.category.deviceConnectivity",
  "camera.upload_failed": "notifications.category.cameraUploadFailed",
  test: "notifications.category.test",
};

/** The message key for a category, or undefined for a code this app does not know yet. */
export function categoryKey(code: string): MessageKey | undefined {
  return CATEGORY_KEYS[code];
}

export const STATUS_KEYS: Record<DeliveryStatus, MessageKey> = {
  pending: "notifications.status.pending",
  delivered: "notifications.status.delivered",
  failed: "notifications.status.failed",
};

const REASON_KEYS: Record<string, MessageKey> = {
  timeout: "notifications.reason.timeout",
  network_error: "notifications.reason.networkError",
  rate_limited: "notifications.reason.rateLimited",
  provider_error: "notifications.reason.providerError",
  token_invalid: "notifications.reason.tokenInvalid",
  chat_not_found: "notifications.reason.chatNotFound",
  bot_forbidden: "notifications.reason.botForbidden",
  bad_request: "notifications.reason.badRequest",
  telegram_disabled: "notifications.reason.telegramDisabled",
  not_configured: "notifications.reason.notConfigured",
  token_unreadable: "notifications.reason.tokenUnreadable",
};

/** Why a message failed, as a message key. Undefined when there is no error code. */
export function reasonKey(code: string | null): MessageKey | undefined {
  if (!code) return undefined;
  return REASON_KEYS[code] ?? "notifications.reason.unknown";
}

const MONTHS: Record<Language, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
};

// WIB is UTC+7 all year, so the offset is applied by hand instead of relying on the
// time-zone data of the phone's JavaScript engine.
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** "14:32" within the last day, otherwise "6 Nov 14:32", in WIB like the web. */
export function shortDeliveryTime(iso: string, now: number, language: Language): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return "—";
  const wib = new Date(time + WIB_OFFSET_MS);
  const clock = `${twoDigits(wib.getUTCHours())}:${twoDigits(wib.getUTCMinutes())}`;
  if (now - time < DAY_MS) return clock;
  return `${wib.getUTCDate()} ${MONTHS[language][wib.getUTCMonth()]} ${clock}`;
}
