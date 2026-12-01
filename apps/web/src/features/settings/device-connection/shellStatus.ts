import type { DeviceConnection } from '../../../lib/api/endpoints'
import type { Translate } from '../../../lib/i18n'
import { componentView, controllerLastSync, deviceStatusLabels, EMPTY_VALUE, formatDeviceTime } from './deviceConnectionStatus'
import type { Tone } from './deviceConnectionStatus'

// The SmartSafe status in the app shell: the sidebar card and the header chip (JB-012).
// It shows the ESP32 Controller's Device Status with the Device Connection page's own labels,
// and never Device Key or PIN details.

export type ShellStatus = {
  tone: Tone
  sidebarTitle: string
  sidebarText: string
  chipName: string
  chipMeta: string
}

/** `connection` is null until the first answer arrives; `now` is the time it was loaded. */
export function shellStatus(connection: DeviceConnection | null, now: number, t: Translate): ShellStatus {
  if (!connection) {
    // Neutral, and the same shape as the other states, so nothing jumps when the answer arrives.
    const loading = t('shellDevice.loading')
    return { tone: 'neutral', sidebarTitle: 'SmartSafe', sidebarText: loading, chipName: 'SmartSafe', chipMeta: loading }
  }

  const smartSafe = connection.smart_safe
  if (!smartSafe) {
    return {
      tone: 'neutral',
      sidebarTitle: t('shellDevice.notRegistered'),
      sidebarText: t('shellDevice.registerHint'),
      chipName: 'SmartSafe',
      chipMeta: t('shellDevice.chipNotRegistered'),
    }
  }

  const { status } = componentView(connection, 'esp32', now, t)
  const { label, tone } = deviceStatusLabels[status]
  const statusText = t(label)
  const lastSync = controllerLastSync(connection)
  return {
    tone,
    sidebarTitle: t('shellDevice.title', { status: statusText }),
    sidebarText: t('shellDevice.lastSync', { time: lastSync ? formatDeviceTime(lastSync, now, t) : EMPTY_VALUE }),
    chipName: smartSafe.device_id,
    chipMeta: statusText,
  }
}
