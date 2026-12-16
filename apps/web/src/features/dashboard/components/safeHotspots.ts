import type { Overview } from '../../../lib/api/endpoints'
import { controllerOf } from '../../../lib/deviceData'

// Kept apart from SafeModel3D so the panel can list hotspots without loading three.js.
export const hotspotIds = ['cam', 'rfid', 'display', 'buttons', 'leds', 'esp32', 'sht', 'mpu', 'reed'] as const
export type HotspotId = (typeof hotspotIds)[number]

/** ok: reporting now. down: the API says it is not reporting. unknown: no data yet, or no per-part status. */
export type HotspotHealth = 'ok' | 'down' | 'unknown'

/**
 * Only parts with a live status in the overview get one: the two boards from their heartbeat,
 * and the reed switch and SHT31 from current telemetry. RFID, MPU6050, the display, buttons,
 * and LEDs report through events or not at all, so they stay unknown.
 */
export function hotspotHealth(overview: Overview | null): Record<HotspotId, HotspotHealth> {
  const health = Object.fromEntries(hotspotIds.map((id) => [id, 'unknown'])) as Record<HotspotId, HotspotHealth>
  if (!overview) return health

  const controllerOnline = controllerOf(overview.components)?.status === 'online'
  const camOnline = overview.components.find((component) => component.kind === 'esp32_cam')?.status === 'online'
  const telemetry = controllerOnline && overview.telemetry && !overview.telemetry.stale ? overview.telemetry : null

  health.esp32 = controllerOnline ? 'ok' : 'down'
  health.cam = camOnline ? 'ok' : 'down'
  health.reed = telemetry ? 'ok' : 'down'
  health.sht = telemetry && telemetry.temperature_c !== null && telemetry.humidity_pct !== null ? 'ok' : 'down'
  return health
}
