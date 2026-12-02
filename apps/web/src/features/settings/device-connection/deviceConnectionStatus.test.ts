import { describe, expect, test } from 'bun:test'
import { ApiRequestError } from '../../../lib/api/client'
import type { DeviceConnection, DeviceDiagnostics } from '../../../lib/api/endpoints'
import {
  actionErrorMessage,
  componentView,
  diagnosticChecks,
  formatAgo,
  formatDeviceTime,
  formatDeviceTimeWithAgo,
  lastSyncText,
  passwordFieldError,
  provisioningView,
  retryAfterText,
  safePinErrorsFromServer,
  safePinView,
  sanitizePinInput,
  validateSafePin,
} from './deviceConnectionStatus'

// 1 Dec 2026, 18:24:30 WIB.
const NOW = Date.parse('2026-12-01T11:24:30.000Z')
const secondsAgo = (seconds: number) => new Date(NOW - seconds * 1000).toISOString()

const noDiagnostics: DeviceDiagnostics = {
  last_telemetry_at: null,
  sensors_reporting: null,
  device_clock_synced: null,
  last_photo_at: null,
  last_photo_failed_at: null,
  pin_in_sync: null,
}

function connection(overrides: Partial<DeviceConnection> = {}): DeviceConnection {
  return {
    smart_safe: {
      device_id: 'JB-SAFE-0001',
      name: 'SmartSafe',
      registration_status: 'active',
      registered_at: '2026-11-30T08:00:00.000Z',
      last_sync_at: secondsAgo(12),
    },
    components: [
      { kind: 'esp32', status: 'online', last_seen_at: secondsAgo(12), firmware_version: '1.2.3', rssi_dbm: -58 },
      { kind: 'esp32_cam', status: 'not_connected', last_seen_at: null, firmware_version: null, rssi_dbm: null },
    ],
    provisioning: [
      { kind: 'esp32', key_configured: true, key_created_at: '2026-11-30T08:05:00.000Z' },
      { kind: 'esp32_cam', key_configured: false, key_created_at: null },
    ],
    diagnostics: noDiagnostics,
    safe_pin: { status: 'not_set', set_at: null, applied_at: null },
    ...overrides,
  }
}

const unregistered: DeviceConnection = { smart_safe: null, components: [], diagnostics: noDiagnostics }

describe('formatDeviceTime', () => {
  test('uses Today and Yesterday in WIB', () => {
    expect(formatDeviceTime(secondsAgo(12), NOW)).toBe('Today, 18:24')
    expect(formatDeviceTime('2026-11-30T11:00:00.000Z', NOW)).toBe('Yesterday, 18:00')
  })

  test('crosses the WIB day boundary, not the UTC one', () => {
    // 17:30 UTC on 30 Nov is 00:30 WIB on 1 Dec.
    expect(formatDeviceTime('2026-11-30T17:30:00.000Z', NOW)).toBe('Today, 00:30')
  })

  test('shows the date for older times and the year for another year', () => {
    expect(formatDeviceTime('2026-11-20T03:05:00.000Z', NOW)).toBe('20 Nov, 10:05')
    expect(formatDeviceTime('2025-11-20T03:05:00.000Z', NOW)).toBe('20 Nov 2025, 10:05')
  })
})

describe('formatAgo', () => {
  test('uses seconds, minutes, hours, and days', () => {
    expect(formatAgo(secondsAgo(12), NOW)).toBe('12s ago')
    expect(formatAgo(secondsAgo(4 * 60 + 5), NOW)).toBe('4m ago')
    expect(formatAgo(secondsAgo(3 * 3600), NOW)).toBe('3h ago')
    expect(formatAgo(secondsAgo(2 * 86400), NOW)).toBe('2d ago')
  })

  test('clamps a time ahead of the browser clock to 0s', () => {
    expect(formatAgo(secondsAgo(-30), NOW)).toBe('0s ago')
  })

  test('combines with the time', () => {
    expect(formatDeviceTimeWithAgo(secondsAgo(12), NOW)).toBe('Today, 18:24 (12s ago)')
  })
})

describe('lastSyncText', () => {
  test('shows the Controller heartbeat with its age', () => {
    expect(lastSyncText(connection(), NOW)).toBe('Today, 18:24 (12s ago)')
  })

  test('is a dash before a heartbeat, without a SmartSafe, or while the Controller is not connected', () => {
    const neverSynced = connection()
    if (neverSynced.smart_safe) neverSynced.smart_safe.last_sync_at = null
    expect(lastSyncText(neverSynced, NOW)).toBe('—')
    expect(lastSyncText(unregistered, NOW)).toBe('—')
    const revoked = connection({
      components: connection().components.map((component) => ({ ...component, status: 'not_connected' as const })),
    })
    expect(lastSyncText(revoked, NOW)).toBe('—')
  })
})

describe('componentView', () => {
  test('formats a connected board', () => {
    expect(componentView(connection(), 'esp32', NOW)).toEqual({
      kind: 'esp32',
      status: 'online',
      heartbeat: 'Today, 18:24',
      firmware: 'v1.2.3',
      rssi: '-58 dBm',
    })
  })

  test('keeps an existing v prefix and shows a dash for missing values', () => {
    const offline = connection({
      components: [
        { kind: 'esp32', status: 'offline', last_seen_at: secondsAgo(600), firmware_version: 'v2.0.0', rssi_dbm: null },
      ],
    })
    expect(componentView(offline, 'esp32', NOW)).toMatchObject({ status: 'offline', firmware: 'v2.0.0', rssi: '—' })
  })

  test('hides stored values while not connected, for example after a Revoke', () => {
    const revoked = connection({
      components: [
        { kind: 'esp32_cam', status: 'not_connected', last_seen_at: secondsAgo(60), firmware_version: '1.0.0', rssi_dbm: -61 },
      ],
    })
    expect(componentView(revoked, 'esp32_cam', NOW)).toEqual({
      kind: 'esp32_cam',
      status: 'not_connected',
      heartbeat: '—',
      firmware: '—',
      rssi: '—',
    })
  })

  test('treats a board missing from the response as not connected', () => {
    expect(componentView(unregistered, 'esp32', NOW).status).toBe('not_connected')
  })
})

describe('provisioningView', () => {
  test('offers Rotate and Revoke with a key, Create without one', () => {
    expect(provisioningView(connection(), 'esp32')).toEqual({
      kind: 'esp32',
      keyConfigured: true,
      canCreate: false,
      canRotate: true,
      canRevoke: true,
    })
    expect(provisioningView(connection(), 'esp32_cam')).toEqual({
      kind: 'esp32_cam',
      keyConfigured: false,
      canCreate: true,
      canRotate: false,
      canRevoke: false,
    })
  })

  test('disables every action before Register', () => {
    expect(provisioningView({ ...unregistered, provisioning: [] }, 'esp32')).toEqual({
      kind: 'esp32',
      keyConfigured: false,
      canCreate: false,
      canRotate: false,
      canRevoke: false,
    })
  })
})

describe('diagnosticChecks', () => {
  const byId = (diagnostics: Partial<DeviceDiagnostics>) =>
    Object.fromEntries(diagnosticChecks({ ...noDiagnostics, ...diagnostics }, NOW).map((check) => [check.id, check]))

  test('keeps the 2–2–1 display order', () => {
    expect(diagnosticChecks(noDiagnostics, NOW).map((check) => check.name)).toEqual([
      'Telemetri diterima',
      'Sensor melapor',
      'Waktu perangkat (NTP)',
      'Sinkron PIN',
      'Upload foto terakhir',
    ])
  })

  test('shows No data for every check before any data', () => {
    expect(diagnosticChecks(noDiagnostics, NOW).every((check) => check.state === 'no_data')).toBe(true)
  })

  test('telemetry: OK within 3 minutes, Warning (Stale) after', () => {
    expect(byId({ last_telemetry_at: secondsAgo(12) }).telemetry).toMatchObject({
      state: 'ok',
      detail: 'Terakhir diterima: Today, 18:24 (12s ago)',
    })
    expect(byId({ last_telemetry_at: secondsAgo(180) }).telemetry.state).toBe('ok')
    const stale = byId({ last_telemetry_at: secondsAgo(181) }).telemetry
    expect(stale.state).toBe('warning')
    expect(stale.detail).toStartWith('Stale')
  })

  test('sensors: OK when reporting, No data when false or null', () => {
    expect(byId({ sensors_reporting: true }).sensors.state).toBe('ok')
    expect(byId({ sensors_reporting: false }).sensors.state).toBe('no_data')
    expect(byId({ sensors_reporting: null }).sensors.state).toBe('no_data')
  })

  test('device clock: OK, Warning, or No data', () => {
    expect(byId({ device_clock_synced: true }).clock.state).toBe('ok')
    expect(byId({ device_clock_synced: false }).clock.state).toBe('warning')
    expect(byId({ device_clock_synced: null }).clock.state).toBe('no_data')
  })

  test('PIN sync: OK, Warning while waiting, or No data', () => {
    expect(byId({ pin_in_sync: true }).pin.state).toBe('ok')
    expect(byId({ pin_in_sync: false }).pin).toMatchObject({
      state: 'warning',
      detail: 'Menunggu konfirmasi dari brankas.',
    })
    expect(byId({ pin_in_sync: null }).pin.state).toBe('no_data')
  })

  test('photo: the newer of photo and failure decides, a tie is a failure', () => {
    expect(byId({ last_photo_at: secondsAgo(60) }).photo).toMatchObject({
      state: 'ok',
      detail: 'Foto terakhir berhasil diunggah (Today, 18:23).',
    })
    expect(byId({ last_photo_failed_at: secondsAgo(60) }).photo.state).toBe('warning')
    expect(byId({ last_photo_at: secondsAgo(30), last_photo_failed_at: secondsAgo(60) }).photo.state).toBe('ok')
    expect(byId({ last_photo_at: secondsAgo(60), last_photo_failed_at: secondsAgo(30) }).photo.state).toBe('warning')
    expect(byId({ last_photo_at: secondsAgo(60), last_photo_failed_at: secondsAgo(60) }).photo.state).toBe('warning')
  })

  test('never includes sensor values', () => {
    const text = JSON.stringify(diagnosticChecks({ ...noDiagnostics, sensors_reporting: true }, NOW))
    expect(text).not.toMatch(/°C|%|suhu|kelembapan/i)
  })
})

describe('safePinView', () => {
  test('shows the firmware PIN indicator only while no PIN was saved', () => {
    expect(safePinView({ status: 'not_set', set_at: null, applied_at: null }, NOW)).toEqual({
      firmwarePinIndicator: 'Menggunakan PIN bawaan firmware',
      pinStatusText: 'PIN bawaan firmware masih digunakan.',
      syncLabel: 'Belum ada PIN baru',
      syncDetail: 'Belum ada waktu penerapan.',
    })
  })

  test('makes no claim about the active PIN while pending', () => {
    const view = safePinView({ status: 'pending', set_at: secondsAgo(60), applied_at: null }, NOW)
    expect(view.firmwarePinIndicator).toBeNull()
    expect(view.pinStatusText).toBe('Menunggu brankas menerapkan PIN baru.')
    expect(view.syncLabel).toBe('Menunggu brankas')
  })

  test('shows when the PIN was applied', () => {
    const view = safePinView({ status: 'applied', set_at: secondsAgo(120), applied_at: secondsAgo(60) }, NOW)
    expect(view.firmwarePinIndicator).toBeNull()
    expect(view.syncLabel).toBe('Sudah diterapkan')
    expect(view.syncDetail).toBe('Diterapkan Today, 18:23.')
  })
})

describe('Safe PIN form', () => {
  const valid = { pin: '432143', confirmPin: '432143', currentPassword: 'secret' }

  test('accepts 6 digits from 1 to 4 with a matching confirmation and a password', () => {
    expect(validateSafePin(valid)).toEqual({})
  })

  test('requires every field', () => {
    expect(validateSafePin({ pin: '', confirmPin: '', currentPassword: '' })).toEqual({
      pin: 'Enter a new PIN.',
      confirmPin: 'Confirm the new PIN.',
      currentPassword: 'Enter your password.',
    })
  })

  test('rejects another length or a digit outside 1–4', () => {
    for (const pin of ['43214', '4321432', '432150', '43214a']) {
      expect(validateSafePin({ ...valid, pin, confirmPin: pin }).pin).toBe('Use exactly 6 digits, each from 1 to 4.')
    }
  })

  test('rejects a confirmation that differs', () => {
    expect(validateSafePin({ ...valid, confirmPin: '432144' }).confirmPin).toBe('The PINs do not match.')
  })

  test('keeps only the digits 1–4, at most 6', () => {
    expect(sanitizePinInput('1a2 05 3-4 4 1 2')).toBe('123441')
    expect(sanitizePinInput('9876')).toBe('')
  })

  test('maps server field errors', () => {
    expect(
      safePinErrorsFromServer({ pin: 'a', confirm_pin: 'b', current_password: 'The current password is incorrect.' }),
    ).toEqual({ pin: 'a', confirmPin: 'b', currentPassword: 'The current password is incorrect.' })
    expect(safePinErrorsFromServer({})).toEqual({})
  })
})

describe('action errors', () => {
  test('explains the rate limit with Retry-After', () => {
    expect(actionErrorMessage(new ApiRequestError(429, 'rate_limited', 'x', {}, 840))).toBe(
      'Too many attempts. Try again in 14 minutes.',
    )
    expect(actionErrorMessage(new ApiRequestError(429, 'rate_limited', 'x', {}, 1))).toBe(
      'Too many attempts. Try again in 1 second.',
    )
    expect(actionErrorMessage(new ApiRequestError(429, 'rate_limited', 'x'))).toBe('Too many attempts. Try again later.')
  })

  test('explains each conflict code', () => {
    expect(actionErrorMessage(new ApiRequestError(409, 'not_registered', 'x'))).toBe('Register the SmartSafe first.')
    expect(actionErrorMessage(new ApiRequestError(409, 'key_exists', 'x'))).toContain('Rotate')
    expect(actionErrorMessage(new ApiRequestError(409, 'no_active_key', 'x'))).toContain('Create')
    expect(actionErrorMessage(new ApiRequestError(409, 'already_registered', 'x'))).toBe(
      'A SmartSafe is already registered.',
    )
  })

  test('falls back to the API message or a generic one', () => {
    expect(actionErrorMessage(new ApiRequestError(0, 'network_error', 'Could not reach SmartSafe.'))).toBe(
      'Could not reach SmartSafe.',
    )
    expect(actionErrorMessage(new Error('boom'))).toBe('Something went wrong. Try again in a moment.')
  })

  test('reads the password field error', () => {
    const wrong = new ApiRequestError(422, 'validation_failed', 'x', {
      current_password: 'The current password is incorrect.',
    })
    expect(passwordFieldError(wrong)).toBe('The current password is incorrect.')
    expect(passwordFieldError(new Error('x'))).toBeUndefined()
  })

  test('formats the retry time', () => {
    expect(retryAfterText(45)).toBe('45 seconds')
    expect(retryAfterText(60)).toBe('1 minute')
    expect(retryAfterText(61)).toBe('2 minutes')
  })
})
