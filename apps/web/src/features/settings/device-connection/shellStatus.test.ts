import { describe, expect, test } from 'bun:test'
import type { DeviceConnection, DeviceStatus } from '../../../lib/api/endpoints'
import { translators } from '../../../lib/i18n/translate'
import { shellStatus } from './shellStatus'

const en = translators.en
const id = translators.id

// 1 Dec 2026, 18:24:30 WIB.
const NOW = Date.parse('2026-12-01T11:24:30.000Z')
const secondsAgo = (seconds: number) => new Date(NOW - seconds * 1000).toISOString()

const diagnostics = {
  last_telemetry_at: null,
  sensors_reporting: null,
  device_clock_synced: null,
  last_photo_at: null,
  last_photo_failed_at: null,
  pin_in_sync: null,
}

function registered(status: DeviceStatus, lastSync: string | null = secondsAgo(12)): DeviceConnection {
  return {
    smart_safe: {
      device_id: 'JB-SAFE-0001',
      name: 'SmartSafe',
      registration_status: 'active',
      registered_at: '2026-11-30T08:00:00.000Z',
      last_sync_at: lastSync,
    },
    components: [
      { kind: 'esp32', status, last_seen_at: lastSync, firmware_version: '1.2.3', rssi_dbm: -58 },
      { kind: 'esp32_cam', status: 'online', last_seen_at: secondsAgo(5), firmware_version: null, rssi_dbm: null },
    ],
    diagnostics,
  }
}

const unregistered: DeviceConnection = { smart_safe: null, components: [], diagnostics }

describe('shellStatus', () => {
  test('is neutral while loading', () => {
    expect(shellStatus(null, 0, id)).toEqual({
      tone: 'neutral',
      sidebarTitle: 'SmartSafe',
      sidebarText: 'Memuat status…',
      chipName: 'SmartSafe',
      chipMeta: 'Memuat status…',
    })
    expect(shellStatus(null, 0, en)).toMatchObject({ sidebarText: 'Loading status…', chipMeta: 'Loading status…' })
  })

  test('without a SmartSafe, points to Device Connection', () => {
    expect(shellStatus(unregistered, NOW, id)).toEqual({
      tone: 'neutral',
      sidebarTitle: 'SmartSafe belum terdaftar',
      sidebarText: 'Daftarkan di Pengaturan > Koneksi perangkat',
      chipName: 'SmartSafe',
      chipMeta: 'Belum terdaftar',
    })
    expect(shellStatus(unregistered, NOW, en)).toEqual({
      tone: 'neutral',
      sidebarTitle: 'SmartSafe not registered',
      sidebarText: 'Register it in Settings > Device connection',
      chipName: 'SmartSafe',
      chipMeta: 'Not registered',
    })
  })

  test('Online shows the Device ID and the Controller Last Sync', () => {
    expect(shellStatus(registered('online'), NOW, id)).toEqual({
      tone: 'success',
      sidebarTitle: 'SmartSafe Online',
      sidebarText: 'Last Sync: Hari ini, 18:24',
      chipName: 'JB-SAFE-0001',
      chipMeta: 'Online',
    })
    expect(shellStatus(registered('online'), NOW, en)).toMatchObject({
      sidebarTitle: 'SmartSafe Online',
      sidebarText: 'Last Sync: Today, 18:24',
    })
  })

  test('Offline is red and keeps the last heartbeat time', () => {
    const offline = registered('offline', '2026-11-30T11:00:00.000Z')
    expect(shellStatus(offline, NOW, id)).toEqual({
      tone: 'danger',
      sidebarTitle: 'SmartSafe Offline',
      sidebarText: 'Last Sync: Kemarin, 18:00',
      chipName: 'JB-SAFE-0001',
      chipMeta: 'Offline',
    })
    expect(shellStatus(offline, NOW, en)).toMatchObject({ sidebarText: 'Last Sync: Yesterday, 18:00' })
  })

  test('Not connected is grey with a dash for Last Sync, using the Device Connection label', () => {
    expect(shellStatus(registered('not_connected'), NOW, id)).toEqual({
      tone: 'neutral',
      sidebarTitle: 'SmartSafe Belum terhubung',
      sidebarText: 'Last Sync: —',
      chipName: 'JB-SAFE-0001',
      chipMeta: 'Belum terhubung',
    })
    expect(shellStatus(registered('not_connected'), NOW, en)).toEqual({
      tone: 'neutral',
      sidebarTitle: 'SmartSafe Not connected',
      sidebarText: 'Last Sync: —',
      chipName: 'JB-SAFE-0001',
      chipMeta: 'Not connected',
    })
  })

  test('follows the ESP32 Controller, not the camera, and treats a missing Controller as not connected', () => {
    const noController = registered('online')
    noController.components = noController.components.filter((component) => component.kind !== 'esp32')
    expect(shellStatus(noController, NOW, en)).toMatchObject({
      tone: 'neutral',
      chipMeta: 'Not connected',
      sidebarText: 'Last Sync: —',
    })
  })

  test('an Online Controller without a heartbeat time shows a dash', () => {
    expect(shellStatus(registered('online', null), NOW, en).sidebarText).toBe('Last Sync: —')
  })
})
