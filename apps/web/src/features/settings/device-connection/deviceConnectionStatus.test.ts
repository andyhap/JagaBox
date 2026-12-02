import { describe, expect, test } from 'bun:test'
import { ApiRequestError } from '../../../lib/api/client'
import type { DeviceConnection, DeviceDiagnostics } from '../../../lib/api/endpoints'
import { translators } from '../../../lib/i18n/translate'
import {
  actionErrorMessage,
  checkLabels,
  componentView,
  deviceStatusLabels,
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

const en = translators.en
const id = translators.id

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
    safe_pin: { status: 'not_set', mode: null, set_at: null, applied_at: null },
    ...overrides,
  }
}

const unregistered: DeviceConnection = { smart_safe: null, components: [], diagnostics: noDiagnostics }

describe('formatDeviceTime', () => {
  test('uses Today and Yesterday in WIB', () => {
    expect(formatDeviceTime(secondsAgo(12), NOW, en)).toBe('Today, 18:24')
    expect(formatDeviceTime('2026-11-30T11:00:00.000Z', NOW, en)).toBe('Yesterday, 18:00')
  })

  test('crosses the WIB day boundary, not the UTC one', () => {
    // 17:30 UTC on 30 Nov is 00:30 WIB on 1 Dec.
    expect(formatDeviceTime('2026-11-30T17:30:00.000Z', NOW, en)).toBe('Today, 00:30')
  })

  test('shows the date for older times and the year for another year', () => {
    expect(formatDeviceTime('2026-11-20T03:05:00.000Z', NOW, en)).toBe('20 Nov, 10:05')
    expect(formatDeviceTime('2025-11-20T03:05:00.000Z', NOW, en)).toBe('20 Nov 2025, 10:05')
  })
})

describe('formatAgo', () => {
  test('uses seconds, minutes, hours, and days', () => {
    expect(formatAgo(secondsAgo(12), NOW, en)).toBe('12s ago')
    expect(formatAgo(secondsAgo(4 * 60 + 5), NOW, en)).toBe('4m ago')
    expect(formatAgo(secondsAgo(3 * 3600), NOW, en)).toBe('3h ago')
    expect(formatAgo(secondsAgo(2 * 86400), NOW, en)).toBe('2d ago')
  })

  test('clamps a time ahead of the browser clock to 0s', () => {
    expect(formatAgo(secondsAgo(-30), NOW, en)).toBe('0s ago')
  })

  test('combines with the time', () => {
    expect(formatDeviceTimeWithAgo(secondsAgo(12), NOW, en)).toBe('Today, 18:24 (12s ago)')
  })
})

describe('device times in Indonesian', () => {
  test('use Hari ini, Kemarin, and Indonesian month names, keeping the WIB clock', () => {
    expect(formatDeviceTime(secondsAgo(12), NOW, id)).toBe('Hari ini, 18:24')
    expect(formatDeviceTime('2026-11-30T11:00:00.000Z', NOW, id)).toBe('Kemarin, 18:00')
    expect(formatDeviceTime('2026-08-20T03:05:00.000Z', NOW, id)).toBe('20 Agu, 10:05')
    expect(formatDeviceTime('2025-10-20T03:05:00.000Z', NOW, id)).toBe('20 Okt 2025, 10:05')
  })

  test('say how long ago in Indonesian', () => {
    expect(formatAgo(secondsAgo(12), NOW, id)).toBe('12 dtk lalu')
    expect(formatAgo(secondsAgo(4 * 60 + 5), NOW, id)).toBe('4 mnt lalu')
    expect(formatAgo(secondsAgo(3 * 3600), NOW, id)).toBe('3 jam lalu')
    expect(formatAgo(secondsAgo(2 * 86400), NOW, id)).toBe('2 hari lalu')
    expect(formatDeviceTimeWithAgo(secondsAgo(12), NOW, id)).toBe('Hari ini, 18:24 (12 dtk lalu)')
  })
})

describe('status labels', () => {
  test('keep the JB-011 texts in Indonesian and translate them in English', () => {
    expect(id(deviceStatusLabels.not_connected.label)).toBe('Belum terhubung')
    expect(en(deviceStatusLabels.not_connected.label)).toBe('Not connected')
    expect(id(deviceStatusLabels.online.label)).toBe('Online')
    expect(en(deviceStatusLabels.offline.label)).toBe('Offline')
    expect([checkLabels.ok, checkLabels.warning, checkLabels.no_data].map(({ label }) => id(label))).toEqual([
      'OK',
      'Peringatan',
      'Tidak ada data',
    ])
    expect([checkLabels.ok, checkLabels.warning, checkLabels.no_data].map(({ label }) => en(label))).toEqual([
      'OK',
      'Warning',
      'No data',
    ])
  })
})

describe('lastSyncText', () => {
  test('shows the Controller heartbeat with its age', () => {
    expect(lastSyncText(connection(), NOW, en)).toBe('Today, 18:24 (12s ago)')
  })

  test('is a dash before a heartbeat, without a SmartSafe, or while the Controller is not connected', () => {
    const neverSynced = connection()
    if (neverSynced.smart_safe) neverSynced.smart_safe.last_sync_at = null
    expect(lastSyncText(neverSynced, NOW, en)).toBe('—')
    expect(lastSyncText(unregistered, NOW, en)).toBe('—')
    const revoked = connection({
      components: connection().components.map((component) => ({ ...component, status: 'not_connected' as const })),
    })
    expect(lastSyncText(revoked, NOW, en)).toBe('—')
  })
})

describe('componentView', () => {
  test('formats a connected board', () => {
    expect(componentView(connection(), 'esp32', NOW, en)).toEqual({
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
    expect(componentView(offline, 'esp32', NOW, en)).toMatchObject({ status: 'offline', firmware: 'v2.0.0', rssi: '—' })
  })

  test('hides stored values while not connected, for example after a Revoke', () => {
    const revoked = connection({
      components: [
        { kind: 'esp32_cam', status: 'not_connected', last_seen_at: secondsAgo(60), firmware_version: '1.0.0', rssi_dbm: -61 },
      ],
    })
    expect(componentView(revoked, 'esp32_cam', NOW, en)).toEqual({
      kind: 'esp32_cam',
      status: 'not_connected',
      heartbeat: '—',
      firmware: '—',
      rssi: '—',
    })
  })

  test('treats a board missing from the response as not connected', () => {
    expect(componentView(unregistered, 'esp32', NOW, en).status).toBe('not_connected')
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
  const byId = (diagnostics: Partial<DeviceDiagnostics>, t = id) =>
    Object.fromEntries(diagnosticChecks({ ...noDiagnostics, ...diagnostics }, NOW, t).map((check) => [check.id, check]))

  test('keeps the 2–2–1 display order', () => {
    expect(diagnosticChecks(noDiagnostics, NOW, id).map((check) => check.name)).toEqual([
      'Telemetri diterima',
      'Sensor melapor',
      'Waktu perangkat (NTP)',
      'Sinkron PIN',
      'Upload foto terakhir',
    ])
  })

  test('shows No data for every check before any data', () => {
    expect(diagnosticChecks(noDiagnostics, NOW, id).every((check) => check.state === 'no_data')).toBe(true)
  })

  test('telemetry: OK within 3 minutes, Warning (Stale) after', () => {
    expect(byId({ last_telemetry_at: secondsAgo(12) }).telemetry).toMatchObject({
      state: 'ok',
      detail: 'Terakhir diterima: Hari ini, 18:24 (12 dtk lalu)',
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
      detail: 'Foto terakhir berhasil diunggah (Hari ini, 18:23).',
    })
    expect(byId({ last_photo_failed_at: secondsAgo(60) }).photo.state).toBe('warning')
    expect(byId({ last_photo_at: secondsAgo(30), last_photo_failed_at: secondsAgo(60) }).photo.state).toBe('ok')
    expect(byId({ last_photo_at: secondsAgo(60), last_photo_failed_at: secondsAgo(30) }).photo.state).toBe('warning')
    expect(byId({ last_photo_at: secondsAgo(60), last_photo_failed_at: secondsAgo(60) }).photo.state).toBe('warning')
  })

  test('reads in English in English mode', () => {
    expect(diagnosticChecks(noDiagnostics, NOW, en).map((check) => check.name)).toEqual([
      'Telemetry received',
      'Sensors reporting',
      'Device time (NTP)',
      'PIN sync',
      'Last photo upload',
    ])
    expect(byId({ last_telemetry_at: secondsAgo(12) }, en).telemetry.detail).toBe('Last received: Today, 18:24 (12s ago)')
    expect(byId({ last_telemetry_at: secondsAgo(181) }, en).telemetry.detail).toStartWith('Stale · last received:')
    expect(byId({ pin_in_sync: false }, en).pin.detail).toBe('Waiting for the safe to confirm.')
    expect(byId({ last_photo_failed_at: secondsAgo(60) }, en).photo.detail).toBe(
      'The last photo upload failed (Today, 18:23).',
    )
  })

  test('never includes sensor values', () => {
    const text = JSON.stringify(diagnosticChecks({ ...noDiagnostics, sensors_reporting: true }, NOW, id))
    expect(text).not.toMatch(/°C|%|suhu|kelembapan/i)
  })
})

describe('safePinView', () => {
  test('shows the firmware PIN indicator only while no PIN was saved', () => {
    expect(safePinView({ status: 'not_set', mode: null, set_at: null, applied_at: null }, NOW, id)).toEqual({
      firmwarePinIndicator: 'Menggunakan PIN bawaan firmware',
      pinStatusText: 'PIN bawaan firmware masih digunakan.',
      syncLabel: 'Belum ada PIN baru',
      syncDetail: 'Belum ada waktu penerapan.',
    })
  })

  test('makes no claim about the active PIN while pending', () => {
    const view = safePinView({ status: 'pending', mode: 'custom', set_at: secondsAgo(60), applied_at: null }, NOW, id)
    expect(view.firmwarePinIndicator).toBeNull()
    expect(view.pinStatusText).toBe('Menunggu brankas menerapkan PIN baru.')
    expect(view.syncLabel).toBe('Menunggu brankas')
  })

  test('reads in English in English mode', () => {
    expect(safePinView({ status: 'not_set', mode: null, set_at: null, applied_at: null }, NOW, en)).toEqual({
      firmwarePinIndicator: 'Using the firmware default PIN',
      pinStatusText: 'The firmware default PIN is still in use.',
      syncLabel: 'No new PIN yet',
      syncDetail: 'Not applied yet.',
    })
    const pending = safePinView({ status: 'pending', mode: 'custom', set_at: secondsAgo(60), applied_at: null }, NOW, en)
    expect(pending.syncLabel).toBe('Waiting for the safe')
    expect(pending.syncDetail).toBe('Saved Today, 18:23 · not applied yet.')
    expect(safePinView({ status: 'applied', mode: 'custom', set_at: null, applied_at: secondsAgo(60) }, NOW, en).syncDetail).toBe(
      'Applied Today, 18:23.',
    )
  })

  test('shows when the PIN was applied', () => {
    const view = safePinView({ status: 'applied', mode: 'custom', set_at: secondsAgo(120), applied_at: secondsAgo(60) }, NOW, id)
    expect(view.firmwarePinIndicator).toBeNull()
    expect(view.syncLabel).toBe('Sudah diterapkan')
    expect(view.syncDetail).toBe('Diterapkan Hari ini, 18:23.')
  })
})

describe('safePinView after a reset to the firmware PIN (JB-013)', () => {
  test('waits for the safe, then shows the firmware PIN indicator again', () => {
    const pending = safePinView({ status: 'pending', mode: 'firmware_default', set_at: secondsAgo(60), applied_at: null }, NOW, id)
    expect(pending).toEqual({
      firmwarePinIndicator: null,
      pinStatusText: 'Menunggu brankas kembali ke PIN bawaan firmware.',
      syncLabel: 'Menunggu brankas',
      syncDetail: 'Dikembalikan Hari ini, 18:23 · belum diterapkan.',
    })
    const applied = safePinView(
      { status: 'applied', mode: 'firmware_default', set_at: secondsAgo(120), applied_at: secondsAgo(60) },
      NOW,
      en,
    )
    expect(applied).toEqual({
      firmwarePinIndicator: 'Using the firmware default PIN',
      pinStatusText: 'The safe uses its firmware default PIN again.',
      syncLabel: 'Applied',
      syncDetail: 'Applied Today, 18:23.',
    })
  })
})

describe('Safe PIN form', () => {
  const valid = { pin: '432143', confirmPin: '432143', currentPassword: 'secret' }

  test('accepts 6 digits from 1 to 4 with a matching confirmation and a password', () => {
    expect(validateSafePin(valid, en)).toEqual({})
  })

  test('requires every field', () => {
    expect(validateSafePin({ pin: '', confirmPin: '', currentPassword: '' }, en)).toEqual({
      pin: 'Enter a new PIN.',
      confirmPin: 'Confirm the new PIN.',
      currentPassword: 'Enter your password.',
    })
  })

  test('rejects another length or a digit outside 1–4', () => {
    for (const pin of ['43214', '4321432', '432150', '43214a']) {
      expect(validateSafePin({ ...valid, pin, confirmPin: pin }, en).pin).toBe('Use exactly 6 digits, each from 1 to 4.')
    }
  })

  test('rejects a confirmation that differs', () => {
    expect(validateSafePin({ ...valid, confirmPin: '432144' }, en).confirmPin).toBe('The PINs do not match.')
  })

  test('words the messages in Indonesian', () => {
    expect(validateSafePin({ pin: '', confirmPin: '', currentPassword: '' }, id)).toEqual({
      pin: 'Masukkan PIN baru.',
      confirmPin: 'Konfirmasi PIN baru.',
      currentPassword: 'Masukkan kata sandi Anda.',
    })
    expect(validateSafePin({ ...valid, confirmPin: '432144' }, id).confirmPin).toBe('PIN tidak cocok.')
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
    expect(actionErrorMessage(new ApiRequestError(429, 'rate_limited', 'x', {}, 840), en)).toBe(
      'Too many attempts. Try again in 14 minutes.',
    )
    expect(actionErrorMessage(new ApiRequestError(429, 'rate_limited', 'x', {}, 1), en)).toBe(
      'Too many attempts. Try again in 1 second.',
    )
    expect(actionErrorMessage(new ApiRequestError(429, 'rate_limited', 'x'), en)).toBe('Too many attempts. Try again later.')
  })

  test('explains each conflict code', () => {
    expect(actionErrorMessage(new ApiRequestError(409, 'not_registered', 'x'), en)).toBe('Register the SmartSafe first.')
    expect(actionErrorMessage(new ApiRequestError(409, 'key_exists', 'x'), en)).toContain('Rotate')
    expect(actionErrorMessage(new ApiRequestError(409, 'no_active_key', 'x'), en)).toContain('Create')
    expect(actionErrorMessage(new ApiRequestError(409, 'already_registered', 'x'), en)).toBe(
      'A SmartSafe is already registered.',
    )
  })

  test('uses the words for a known code, the API message for an unknown one, or a generic one', () => {
    expect(actionErrorMessage(new ApiRequestError(0, 'network_error', 'Could not reach SmartSafe.'), en)).toBe(
      'Could not reach SmartSafe. Check your connection and try again.',
    )
    expect(actionErrorMessage(new ApiRequestError(400, 'a_new_code', 'A new server message.'), id)).toBe(
      'A new server message.',
    )
    expect(actionErrorMessage(new Error('boom'), en)).toBe('Something went wrong. Try again in a moment.')
  })

  test('reads the password field error', () => {
    const wrong = new ApiRequestError(422, 'validation_failed', 'x', {
      current_password: 'The current password is incorrect.',
    })
    expect(passwordFieldError(wrong, en)).toBe('The current password is incorrect.')
    expect(passwordFieldError(new Error('x'), en)).toBeUndefined()
  })

  test('words the errors in Indonesian', () => {
    expect(actionErrorMessage(new ApiRequestError(429, 'rate_limited', 'x', {}, 840), id)).toBe(
      'Terlalu banyak percobaan. Coba lagi dalam 14 menit.',
    )
    expect(actionErrorMessage(new ApiRequestError(409, 'not_registered', 'x'), id)).toBe(
      'Daftarkan SmartSafe terlebih dahulu.',
    )
    expect(actionErrorMessage(new ApiRequestError(403, 'forbidden', 'x'), id)).toBe(
      'Hanya akun Master yang dapat melakukan ini.',
    )
    const wrong = new ApiRequestError(422, 'validation_failed', 'x', {
      current_password: 'The current password is incorrect.',
    })
    expect(passwordFieldError(wrong, id)).toBe('Kata sandi saat ini salah.')
    expect(retryAfterText(45, id)).toBe('45 detik')
  })

  test('formats the retry time', () => {
    expect(retryAfterText(45, en)).toBe('45 seconds')
    expect(retryAfterText(60, en)).toBe('1 minute')
    expect(retryAfterText(61, en)).toBe('2 minutes')
  })
})
