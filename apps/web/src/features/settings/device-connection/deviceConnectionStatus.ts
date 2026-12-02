import { ApiRequestError, errorMessage, fieldErrors } from '../../../lib/api/client'
import type {
  DeviceConnection,
  DeviceDiagnostics,
  DeviceKind,
  DeviceStatus,
  SafePinStatus,
} from '../../../lib/api/endpoints'
import type { Language, MessageKey, Translate } from '../../../lib/i18n'

// Display rules for Settings / Device Connection
// (docs/design/handoffs/settings-device-connection-design-handoff.md, api-contracts.md section 8).
// The API sends raw facts; this module turns them into the labels on screen, in the chosen
// language. In Indonesian the status and diagnostic texts are the handoff's own words.

export const POLL_INTERVAL_MS = 15_000
// Telemetry arrives every 60 s; a reading older than 3 min is Stale.
export const STALE_TELEMETRY_MS = 3 * 60 * 1000
export const EMPTY_VALUE = '—'

export const componentKinds: readonly DeviceKind[] = ['esp32', 'esp32_cam']

// Product names, the same in both languages.
export const componentNames: Record<DeviceKind, string> = { esp32: 'ESP32 Controller', esp32_cam: 'ESP32-CAM' }

export const componentDescriptions: Record<DeviceKind, MessageKey> = {
  esp32: 'dc.component.esp32',
  esp32_cam: 'dc.component.esp32Cam',
}

export type Tone = 'success' | 'warning' | 'danger' | 'neutral'

/** A status label as a message key, so the badge reads in the chosen language. */
export type StatusLabel = { label: MessageKey; tone: Tone }

// Time

const WIB = 'Asia/Jakarta'
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: WIB, year: 'numeric', month: '2-digit', day: '2-digit' })
const hourMinute = new Intl.DateTimeFormat('en-GB', { timeZone: WIB, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

function dateFormats(locale: string) {
  return {
    dayMonth: new Intl.DateTimeFormat(locale, { timeZone: WIB, day: 'numeric', month: 'short' }),
    dayMonthYear: new Intl.DateTimeFormat(locale, { timeZone: WIB, day: 'numeric', month: 'short', year: 'numeric' }),
  }
}

const dates: Record<Language, ReturnType<typeof dateFormats>> = { en: dateFormats('en-GB'), id: dateFormats('id-ID') }

const DAY_MS = 24 * 60 * 60 * 1000

/** "Today, 18:24", "Yesterday, 18:24", "28 Nov, 18:24", or "28 Nov 2025, 18:24", in WIB and the chosen language. */
export function formatDeviceTime(iso: string, now: number, t: Translate): string {
  const date = new Date(iso)
  const day = dayKey.format(date)
  const time = hourMinute.format(date)
  if (day === dayKey.format(now)) return t('time.today', { time })
  if (day === dayKey.format(now - DAY_MS)) return t('time.yesterday', { time })
  const sameYear = day.slice(0, 4) === dayKey.format(now).slice(0, 4)
  const { dayMonth, dayMonthYear } = dates[t.language]
  return `${(sameYear ? dayMonth : dayMonthYear).format(date)}, ${time}`
}

/** "12s ago", "4m ago", "3h ago", "2d ago". A time ahead of the browser clock reads "0s ago". */
export function formatAgo(iso: string, now: number, t: Translate): string {
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return t('time.secondsAgo', { n: seconds })
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return t('time.minutesAgo', { n: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return t('time.hoursAgo', { n: hours })
  return t('time.daysAgo', { n: Math.floor(hours / 24) })
}

/** "Today, 18:24 (12s ago)". */
export function formatDeviceTimeWithAgo(iso: string, now: number, t: Translate): string {
  return `${formatDeviceTime(iso, now, t)} (${formatAgo(iso, now, t)})`
}

// Registered Devices

export const registrationLabels = {
  active: { label: 'dc.registration.active', tone: 'success' },
  inactive: { label: 'dc.registration.inactive', tone: 'neutral' },
} as const satisfies Record<string, StatusLabel>

/** Last Sync is the Controller's heartbeat; it is not shown while the Controller is not connected. */
export function controllerLastSync(connection: DeviceConnection): string | null {
  const lastSync = connection.smart_safe?.last_sync_at
  const controller = connection.components.find((component) => component.kind === 'esp32')
  if (!lastSync || !controller || controller.status === 'not_connected') return null
  return lastSync
}

export function lastSyncText(connection: DeviceConnection, now: number, t: Translate): string {
  const lastSync = controllerLastSync(connection)
  return lastSync ? formatDeviceTimeWithAgo(lastSync, now, t) : EMPTY_VALUE
}

// Device Components

export const deviceStatusLabels: Record<DeviceStatus, StatusLabel> = {
  online: { label: 'dc.status.online', tone: 'success' },
  offline: { label: 'dc.status.offline', tone: 'danger' },
  not_connected: { label: 'dc.status.notConnected', tone: 'neutral' },
}

export type ComponentView = {
  kind: DeviceKind
  status: DeviceStatus
  heartbeat: string
  firmware: string
  rssi: string
}

/**
 * A board missing from the response (no SmartSafe yet) reads as not connected. While a board
 * is not connected its stored values are hidden, even when the API still returns them.
 */
export function componentView(connection: DeviceConnection, kind: DeviceKind, now: number, t: Translate): ComponentView {
  const component = connection.components.find((item) => item.kind === kind)
  if (!component || component.status === 'not_connected') {
    return { kind, status: 'not_connected', heartbeat: EMPTY_VALUE, firmware: EMPTY_VALUE, rssi: EMPTY_VALUE }
  }
  const firmware = component.firmware_version
  return {
    kind,
    status: component.status,
    heartbeat: component.last_seen_at ? formatDeviceTime(component.last_seen_at, now, t) : EMPTY_VALUE,
    firmware: firmware ? (/^v/i.test(firmware) ? firmware : `v${firmware}`) : EMPTY_VALUE,
    rssi: component.rssi_dbm === null ? EMPTY_VALUE : `${component.rssi_dbm} dBm`,
  }
}

// Device Provisioning

export type KeyAction = 'create' | 'rotate' | 'revoke'

export type ProvisioningView = {
  kind: DeviceKind
  keyConfigured: boolean
  canCreate: boolean
  canRotate: boolean
  canRevoke: boolean
}

/** Every action needs a registered SmartSafe; Create only without a key, Rotate and Revoke only with one. */
export function provisioningView(connection: DeviceConnection, kind: DeviceKind): ProvisioningView {
  const keyConfigured = connection.provisioning?.find((item) => item.kind === kind)?.key_configured ?? false
  const registered = connection.smart_safe !== null
  return {
    kind,
    keyConfigured,
    canCreate: registered && !keyConfigured,
    canRotate: registered && keyConfigured,
    canRevoke: registered && keyConfigured,
  }
}

export const keyStatusLabels = {
  configured: { label: 'dc.key.configured', tone: 'success' },
  missing: { label: 'dc.key.missing', tone: 'warning' },
} as const satisfies Record<string, StatusLabel>

// Device Diagnostics

export type CheckState = 'ok' | 'warning' | 'no_data'

export const checkLabels: Record<CheckState, StatusLabel> = {
  ok: { label: 'dc.check.ok', tone: 'success' },
  warning: { label: 'dc.check.warning', tone: 'warning' },
  no_data: { label: 'dc.check.noData', tone: 'neutral' },
}

export type DiagnosticCheck = {
  id: 'telemetry' | 'sensors' | 'clock' | 'pin' | 'photo'
  name: string
  description: string
  state: CheckState
  detail: string
}

type CheckResult = Pick<DiagnosticCheck, 'state' | 'detail'>

function telemetryCheck(lastTelemetryAt: string | null, now: number, t: Translate): CheckResult {
  if (!lastTelemetryAt) return { state: 'no_data', detail: t('dc.check.telemetryNone') }
  const time = formatDeviceTimeWithAgo(lastTelemetryAt, now, t)
  if (now - new Date(lastTelemetryAt).getTime() > STALE_TELEMETRY_MS) {
    return { state: 'warning', detail: t('dc.check.telemetryStale', { time }) }
  }
  return { state: 'ok', detail: t('dc.check.telemetryOk', { time }) }
}

function sensorsCheck(reporting: boolean | null, t: Translate): CheckResult {
  if (reporting === true) return { state: 'ok', detail: t('dc.check.sensorsOk') }
  if (reporting === false) return { state: 'no_data', detail: t('dc.check.sensorsInvalid') }
  return { state: 'no_data', detail: t('dc.check.telemetryNone') }
}

function clockCheck(synced: boolean | null, t: Translate): CheckResult {
  if (synced === true) return { state: 'ok', detail: t('dc.check.clockOk') }
  if (synced === false) return { state: 'warning', detail: t('dc.check.clockWarning') }
  return { state: 'no_data', detail: t('dc.check.clockNone') }
}

function pinCheck(inSync: boolean | null, t: Translate): CheckResult {
  if (inSync === true) return { state: 'ok', detail: t('dc.check.pinOk') }
  if (inSync === false) return { state: 'warning', detail: t('dc.check.pinWarning') }
  return { state: 'no_data', detail: t('dc.check.pinNone') }
}

/** The newer of the last photo and the last failure decides; a tie counts as a failure. */
function photoCheck(lastPhotoAt: string | null, lastFailedAt: string | null, now: number, t: Translate): CheckResult {
  if (!lastPhotoAt && !lastFailedAt) return { state: 'no_data', detail: t('dc.check.photoNone') }
  const photoTime = lastPhotoAt ? new Date(lastPhotoAt).getTime() : -Infinity
  const failedTime = lastFailedAt ? new Date(lastFailedAt).getTime() : -Infinity
  if (lastFailedAt && failedTime >= photoTime) {
    return { state: 'warning', detail: t('dc.check.photoFailed', { time: formatDeviceTime(lastFailedAt, now, t) }) }
  }
  return { state: 'ok', detail: t('dc.check.photoOk', { time: formatDeviceTime(lastPhotoAt as string, now, t) }) }
}

/** The five health checks in display order (row by row in the 2–2–1 grid). Never sensor values. */
export function diagnosticChecks(diagnostics: DeviceDiagnostics, now: number, t: Translate): DiagnosticCheck[] {
  return [
    {
      id: 'telemetry',
      name: t('dc.check.telemetry'),
      description: t('dc.check.telemetryText'),
      ...telemetryCheck(diagnostics.last_telemetry_at, now, t),
    },
    {
      id: 'sensors',
      name: t('dc.check.sensors'),
      description: t('dc.check.sensorsText'),
      ...sensorsCheck(diagnostics.sensors_reporting, t),
    },
    {
      id: 'clock',
      name: t('dc.check.clock'),
      description: t('dc.check.clockText'),
      ...clockCheck(diagnostics.device_clock_synced, t),
    },
    {
      id: 'pin',
      name: t('dc.check.pin'),
      description: t('dc.check.pinText'),
      ...pinCheck(diagnostics.pin_in_sync, t),
    },
    {
      id: 'photo',
      name: t('dc.check.photo'),
      description: t('dc.check.photoText'),
      ...photoCheck(diagnostics.last_photo_at, diagnostics.last_photo_failed_at, now, t),
    },
  ]
}

// Safe PIN

export type SafePinView = {
  /** Only while no PIN was ever saved: then the safe is known to use its firmware PIN. */
  firmwarePinIndicator: string | null
  pinStatusText: string
  syncLabel: string
  syncDetail: string
}

export function safePinView(safePin: SafePinStatus, now: number, t: Translate): SafePinView {
  switch (safePin.status) {
    case 'not_set':
      return {
        firmwarePinIndicator: t('dc.pin.firmwareIndicator'),
        pinStatusText: t('dc.pin.firmwareText'),
        syncLabel: t('dc.pin.notSet'),
        syncDetail: t('dc.pin.notSetDetail'),
      }
    case 'pending':
      // The API does not say which PIN the safe uses meanwhile, so nothing is claimed here.
      if (safePin.mode === 'firmware_default') {
        return {
          firmwarePinIndicator: null,
          pinStatusText: t('dc.pin.resetPendingText'),
          syncLabel: t('dc.pin.pending'),
          syncDetail: safePin.set_at
            ? t('dc.pin.resetPendingSince', { time: formatDeviceTime(safePin.set_at, now, t) })
            : t('dc.pin.pendingDetail'),
        }
      }
      return {
        firmwarePinIndicator: null,
        pinStatusText: t('dc.pin.pendingText'),
        syncLabel: t('dc.pin.pending'),
        syncDetail: safePin.set_at
          ? t('dc.pin.pendingSince', { time: formatDeviceTime(safePin.set_at, now, t) })
          : t('dc.pin.pendingDetail'),
      }
    case 'applied':
      // After a reset the indicator comes back only once the safe has applied it.
      if (safePin.mode === 'firmware_default') {
        return {
          firmwarePinIndicator: t('dc.pin.firmwareIndicator'),
          pinStatusText: t('dc.pin.resetAppliedText'),
          syncLabel: t('dc.pin.applied'),
          syncDetail: safePin.applied_at ? t('dc.pin.appliedAt', { time: formatDeviceTime(safePin.applied_at, now, t) }) : '',
        }
      }
      return {
        firmwarePinIndicator: null,
        pinStatusText: t('dc.pin.appliedText'),
        syncLabel: t('dc.pin.applied'),
        syncDetail: safePin.applied_at ? t('dc.pin.appliedAt', { time: formatDeviceTime(safePin.applied_at, now, t) }) : '',
      }
  }
}

export const SAFE_PIN_PATTERN = /^[1-4]{6}$/

/** Keeps only the digits 1–4, at most 6, as the safe has buttons B1–B4. */
export function sanitizePinInput(value: string): string {
  return value.replace(/[^1-4]/g, '').slice(0, 6)
}

export type SafePinValues = { pin: string; confirmPin: string; currentPassword: string }
export type SafePinErrors = Partial<Record<keyof SafePinValues, string>>

export function validateSafePin({ pin, confirmPin, currentPassword }: SafePinValues, t: Translate): SafePinErrors {
  const errors: SafePinErrors = {}
  if (!pin) errors.pin = t('validation.pin')
  else if (!SAFE_PIN_PATTERN.test(pin)) errors.pin = t('validation.pinFormat')

  if (!confirmPin) errors.confirmPin = t('validation.confirmPin')
  else if (confirmPin !== pin) errors.confirmPin = t('validation.pinsMismatch')

  if (!currentPassword) errors.currentPassword = t('validation.password')
  return errors
}

/** Maps the API field names of a 422 (already in the chosen language) to the form fields. */
export function safePinErrorsFromServer(fields: Record<string, string>): SafePinErrors {
  const errors: SafePinErrors = {}
  if (fields.pin) errors.pin = fields.pin
  if (fields.confirm_pin) errors.confirmPin = fields.confirm_pin
  if (fields.current_password) errors.currentPassword = fields.current_password
  return errors
}

// Errors from the Register, Device Key, and Safe PIN routes

export function retryAfterText(seconds: number, t: Translate): string {
  if (seconds < 60) return t(seconds === 1 ? 'time.second' : 'time.seconds', { n: seconds })
  const minutes = Math.ceil(seconds / 60)
  return t(minutes === 1 ? 'time.minute' : 'time.minutes', { n: minutes })
}

/** A message for the dialog notice; field errors are shown on their fields instead. */
export function actionErrorMessage(error: unknown, t: Translate): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 429) {
      return error.retryAfterSeconds
        ? t('apiError.rateLimitedFor', { time: retryAfterText(error.retryAfterSeconds, t) })
        : t('apiError.rate_limited')
    }
    if (error.status === 403 && error.code === 'forbidden') return t('apiError.masterOnly')
  }
  return errorMessage(error, t)
}

/** The password field error from a 422, if any, in the chosen language. */
export function passwordFieldError(error: unknown, t: Translate): string | undefined {
  return fieldErrors(error, t).current_password
}
