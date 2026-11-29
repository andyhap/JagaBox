import { Elysia } from 'elysia'
import { deviceGuard } from '../lib/device-guard'
import type { DeviceGuardOptions } from '../lib/device-guard'
import { componentName, formatDeviceId } from '../services/device-registry'

export type DeviceRoutesOptions = DeviceGuardOptions

// Routes the boards call with their Device Key (docs/system-design/device-communication.md,
// section 4). A user session is never accepted here.
export function deviceRoutes(options: DeviceRoutesOptions) {
  return new Elysia({ prefix: '/api/v1/device' })
    .use(deviceGuard(options))
    .onAfterHandle(({ set }) => {
      set.headers['cache-control'] = 'no-store'
    })
    .get(
      '/whoami',
      ({ device }) => ({
        id: device.component.id,
        kind: device.component.kind,
        name: componentName(device.component.kind),
        device_id: formatDeviceId(device.safe.number),
      }),
      { device: true },
    )
}
