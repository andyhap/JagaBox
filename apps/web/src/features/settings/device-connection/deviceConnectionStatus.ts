import { ApiRequestError, errorMessage } from '../../../lib/api/client'
import type {
  DeviceConnection,
  DeviceDiagnostics,
  DeviceKind,
  DeviceStatus,
  SafePinStatus,
} from '../../../lib/api/endpoints'

// Display rules for Settings / Device Connection
// (docs/design/handoffs/settings-device-connection-design-handoff.md, api-contracts.md section 8).
// The API sends raw facts; this module turns them into the labels on screen. Status and
// diagnostic texts stay in Indonesian as in the handoff; form messages are in English.

export const POLL_INTERVAL_MS = 15_000
// Telemetry arrives every 60 s; a reading older than 3 min is Stale.
export const STALE_TELEMETRY_MS = 3 * 60 * 1000
export const EMPTY_VALUE = '—'

export const componentKinds: readonly DeviceKind[] = ['esp32', 'esp32_cam']

export const componentText: Record<DeviceKind, { name: string; description: string }> = {
  esp32: { name: 'ESP32 Controller', description: 'Main controller (sensor, actuator, komunikasi)' },
  esp32_cam: { name: 'ESP32-CAM', description: 'Modul kamera (capture dan upload foto)' },
}

export type Tone = 'success' | 'warning' | 'danger' | 'neutral'

// Time

const WIB = 'Asia/Jakarta'
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: WIB, year: 'numeric', month: '2-digit', day: '2-digit' })
const hourMinute = new Intl.DateTimeFormat('en-GB', { timeZone: WIB, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const dayMonth = new Intl.DateTimeFormat('en-GB', { timeZone: WIB, day: 'numeric', month: 'short' })
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { timeZone: WIB, day: 'numeric', month: 'short', year: 'numeric' })

const DAY_MS = 24 * 60 * 60 * 1000

/** "Today, 18:24", "Yesterday, 18:24", "28 Nov, 18:24", or "28 Nov 2025, 18:24", in WIB. */
export function formatDeviceTime(iso: string, now: number): string {
  const date = new Date(iso)
  const day = dayKey.format(date)
  const time = hourMinute.format(date)
  if (day === dayKey.format(now)) return `Today, ${time}`
  if (day === dayKey.format(now - DAY_MS)) return `Yesterday, ${time}`
  const sameYear = day.slice(0, 4) === dayKey.format(now).slice(0, 4)
  return `${(sameYear ? dayMonth : dayMonthYear).format(date)}, ${time}`
}

/** "12s ago", "4m ago", "3h ago", "2d ago". A time ahead of the browser clock reads "0s ago". */
export function formatAgo(iso: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000))
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

/** "Today, 18:24 (12s ago)". */
export function formatDeviceTimeWithAgo(iso: string, now: number): string {
  return `${formatDeviceTime(iso, now)} (${formatAgo(iso, now)})`
}

// Registered Devices

export const registrationLabels = {
  active: { label: 'Active', tone: 'success' },
  inactive: { label: 'Inactive', tone: 'neutral' },
} as const satisfies Record<string, { label: string; tone: Tone }>

/** Last Sync is the Controller's heartbeat; it is not shown while the Controller is not connected. */
export function lastSyncText(connection: DeviceConnection, now: number): string {
  const lastSync = connection.smart_safe?.last_sync_at
  const controller = connection.components.find((component) => component.kind === 'esp32')
  if (!lastSync || !controller || controller.status === 'not_connected') return EMPTY_VALUE
  return formatDeviceTimeWithAgo(lastSync, now)
}

// Device Components

export const deviceStatusLabels: Record<DeviceStatus, { label: string; tone: Tone }> = {
  online: { label: 'Online', tone: 'success' },
  offline: { label: 'Offline', tone: 'danger' },
  not_connected: { label: 'Belum terhubung', tone: 'neutral' },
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
export function componentView(connection: DeviceConnection, kind: DeviceKind, now: number): ComponentView {
  const component = connection.components.find((item) => item.kind === kind)
  if (!component || component.status === 'not_connected') {
    return { kind, status: 'not_connected', heartbeat: EMPTY_VALUE, firmware: EMPTY_VALUE, rssi: EMPTY_VALUE }
  }
  const firmware = component.firmware_version
  return {
    kind,
    status: component.status,
    heartbeat: component.last_seen_at ? formatDeviceTime(component.last_seen_at, now) : EMPTY_VALUE,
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
  configured: { label: 'Key Configured', tone: 'success' },
  missing: { label: 'No Key', tone: 'warning' },
} as const satisfies Record<string, { label: string; tone: Tone }>

// Device Diagnostics

export type CheckState = 'ok' | 'warning' | 'no_data'

export const checkLabels: Record<CheckState, { label: string; tone: Tone }> = {
  ok: { label: 'OK', tone: 'success' },
  warning: { label: 'Peringatan', tone: 'warning' },
  no_data: { label: 'Tidak ada data', tone: 'neutral' },
}

export type DiagnosticCheck = {
  id: 'telemetry' | 'sensors' | 'clock' | 'pin' | 'photo'
  name: string
  description: string
  state: CheckState
  detail: string
}

function telemetryCheck(lastTelemetryAt: string | null, now: number): Pick<DiagnosticCheck, 'state' | 'detail'> {
  if (!lastTelemetryAt) return { state: 'no_data', detail: 'Belum ada telemetri yang diterima.' }
  const when = formatDeviceTimeWithAgo(lastTelemetryAt, now)
  if (now - new Date(lastTelemetryAt).getTime() > STALE_TELEMETRY_MS) {
    return { state: 'warning', detail: `Stale · terakhir diterima: ${when}` }
  }
  return { state: 'ok', detail: `Terakhir diterima: ${when}` }
}

function sensorsCheck(reporting: boolean | null): Pick<DiagnosticCheck, 'state' | 'detail'> {
  if (reporting === true) return { state: 'ok', detail: 'Data sensor diterima dan valid.' }
  if (reporting === false) return { state: 'no_data', detail: 'Telemetri terakhir tanpa nilai SHT31 yang valid.' }
  return { state: 'no_data', detail: 'Belum ada telemetri yang diterima.' }
}

function clockCheck(synced: boolean | null): Pick<DiagnosticCheck, 'state' | 'detail'> {
  if (synced === true) return { state: 'ok', detail: 'Event memakai waktu perangkat (NTP).' }
  if (synced === false) return { state: 'warning', detail: 'Hanya memakai waktu terima server (received_at).' }
  return { state: 'no_data', detail: 'Sumber waktu belum dapat diperiksa.' }
}

function pinCheck(inSync: boolean | null): Pick<DiagnosticCheck, 'state' | 'detail'> {
  if (inSync === true) return { state: 'ok', detail: 'Brankas sudah menerapkan PIN terbaru.' }
  if (inSync === false) return { state: 'warning', detail: 'Menunggu konfirmasi dari brankas.' }
  return { state: 'no_data', detail: 'Belum ada PIN baru yang disimpan.' }
}

/** The newer of the last photo and the last failure decides; a tie counts as a failure. */
function photoCheck(
  lastPhotoAt: string | null,
  lastFailedAt: string | null,
  now: number,
): Pick<DiagnosticCheck, 'state' | 'detail'> {
  if (!lastPhotoAt && !lastFailedAt) return { state: 'no_data', detail: 'Belum ada hasil upload foto.' }
  const photoTime = lastPhotoAt ? new Date(lastPhotoAt).getTime() : -Infinity
  const failedTime = lastFailedAt ? new Date(lastFailedAt).getTime() : -Infinity
  if (lastFailedAt && failedTime >= photoTime) {
    return { state: 'warning', detail: `Upload foto terakhir gagal (${formatDeviceTime(lastFailedAt, now)}).` }
  }
  return { state: 'ok', detail: `Foto terakhir berhasil diunggah (${formatDeviceTime(lastPhotoAt as string, now)}).` }
}

/** The five health checks in display order (row by row in the 2–2–1 grid). Never sensor values. */
export function diagnosticChecks(diagnostics: DeviceDiagnostics, now: number): DiagnosticCheck[] {
  return [
    {
      id: 'telemetry',
      name: 'Telemetri diterima',
      description: 'Penerimaan data dari ESP32 Controller.',
      ...telemetryCheck(diagnostics.last_telemetry_at, now),
    },
    {
      id: 'sensors',
      name: 'Sensor melapor',
      description: 'SHT31 mengirim nilai valid ke server.',
      ...sensorsCheck(diagnostics.sensors_reporting),
    },
    {
      id: 'clock',
      name: 'Waktu perangkat (NTP)',
      description: 'Sumber waktu yang dipakai pada event.',
      ...clockCheck(diagnostics.device_clock_synced),
    },
    {
      id: 'pin',
      name: 'Sinkron PIN',
      description: 'Kesesuaian versi PIN server dengan brankas.',
      ...pinCheck(diagnostics.pin_in_sync),
    },
    {
      id: 'photo',
      name: 'Upload foto terakhir',
      description: 'Status pengiriman foto dari ESP32-CAM.',
      ...photoCheck(diagnostics.last_photo_at, diagnostics.last_photo_failed_at, now),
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

export function safePinView(safePin: SafePinStatus, now: number): SafePinView {
  switch (safePin.status) {
    case 'not_set':
      return {
        firmwarePinIndicator: 'Menggunakan PIN bawaan firmware',
        pinStatusText: 'PIN bawaan firmware masih digunakan.',
        syncLabel: 'Belum ada PIN baru',
        syncDetail: 'Belum ada waktu penerapan.',
      }
    case 'pending':
      // The API does not say which PIN the safe uses meanwhile, so nothing is claimed here.
      return {
        firmwarePinIndicator: null,
        pinStatusText: 'Menunggu brankas menerapkan PIN baru.',
        syncLabel: 'Menunggu brankas',
        syncDetail: safePin.set_at
          ? `Disimpan ${formatDeviceTime(safePin.set_at, now)} · belum diterapkan.`
          : 'Belum diterapkan.',
      }
    case 'applied':
      return {
        firmwarePinIndicator: null,
        pinStatusText: 'Brankas memakai PIN terbaru yang disimpan.',
        syncLabel: 'Sudah diterapkan',
        syncDetail: safePin.applied_at ? `Diterapkan ${formatDeviceTime(safePin.applied_at, now)}.` : '',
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

export function validateSafePin({ pin, confirmPin, currentPassword }: SafePinValues): SafePinErrors {
  const errors: SafePinErrors = {}
  if (!pin) errors.pin = 'Enter a new PIN.'
  else if (!SAFE_PIN_PATTERN.test(pin)) errors.pin = 'Use exactly 6 digits, each from 1 to 4.'

  if (!confirmPin) errors.confirmPin = 'Confirm the new PIN.'
  else if (confirmPin !== pin) errors.confirmPin = 'The PINs do not match.'

  if (!currentPassword) errors.currentPassword = 'Enter your password.'
  return errors
}

export function safePinErrorsFromServer(fields: Record<string, string>): SafePinErrors {
  const errors: SafePinErrors = {}
  if (fields.pin) errors.pin = fields.pin
  if (fields.confirm_pin) errors.confirmPin = fields.confirm_pin
  if (fields.current_password) errors.currentPassword = fields.current_password
  return errors
}

// Errors from the Register, Device Key, and Safe PIN routes

export function retryAfterText(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? '' : 's'}`
  const minutes = Math.ceil(seconds / 60)
  return `${minutes} minute${minutes === 1 ? '' : 's'}`
}

const conflictMessages: Record<string, string> = {
  not_registered: 'Register the SmartSafe first.',
  already_registered: 'A SmartSafe is already registered.',
  key_exists: 'This board already has a key. Use Rotate to replace it.',
  no_active_key: 'This board has no active key. Use Create to add one.',
}

/** A message for the dialog notice; field errors are shown on their fields instead. */
export function actionErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 429) {
      return error.retryAfterSeconds
        ? `Too many attempts. Try again in ${retryAfterText(error.retryAfterSeconds)}.`
        : 'Too many attempts. Try again later.'
    }
    if (error.status === 409 && conflictMessages[error.code]) return conflictMessages[error.code]
    if (error.status === 403 && error.code === 'forbidden') return 'Only the Master account can do this.'
  }
  return errorMessage(error)
}

/** The password field error from a 422, if any. */
export function passwordFieldError(error: unknown): string | undefined {
  return error instanceof ApiRequestError ? error.fields.current_password : undefined
}
