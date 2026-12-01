import { useState } from 'react'
import { CopyIcon, CubeIcon, RefreshIcon } from '../../../components/ui/icons'
import { registerSmartSafe } from '../../../lib/api/endpoints'
import type { DeviceConnection } from '../../../lib/api/endpoints'
import { ApiRequestError } from '../../../lib/api/client'
import { actionErrorMessage, lastSyncText, registrationLabels } from './deviceConnectionStatus'
import { SectionHeader, StatusBadge } from './SectionParts'

type RegisteredDevicesSectionProps = {
  connection: DeviceConnection
  now: number
  isMaster: boolean
  onRegistered: (connection: DeviceConnection) => void
  onStale: () => void
}

export function RegisteredDevicesSection({ connection, now, isMaster, onRegistered, onStale }: RegisteredDevicesSectionProps) {
  const [notice, setNotice] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const smartSafe = connection.smart_safe

  async function handleRegister() {
    setIsRegistering(true)
    setNotice('Registering the SmartSafe…')
    try {
      onRegistered(await registerSmartSafe())
      setNotice('SmartSafe registered.')
    } catch (error) {
      setNotice(`SmartSafe not registered. ${actionErrorMessage(error)}`)
      if (error instanceof ApiRequestError && error.code === 'already_registered') onStale()
    } finally {
      setIsRegistering(false)
    }
  }

  async function handleCopy(deviceId: string) {
    try {
      await navigator.clipboard.writeText(deviceId)
      setNotice('Device ID copied.')
    } catch {
      setNotice('Could not copy automatically. Select the Device ID and copy it.')
    }
  }

  return (
    <section className="panel dc-section" aria-labelledby="dc-registered-title">
      <SectionHeader
        id="dc-registered-title"
        Icon={CubeIcon}
        title="Registered Devices"
        subtitle="Status pendaftaran brankas di sistem."
      />

      {smartSafe ? (
        <div className="dc-device-row">
          <div className="dc-device-row__identity">
            <p className="dc-device-row__name">{smartSafe.name}</p>
            <p className="dc-device-row__description">Brankas pintar (ESP32 Controller + ESP32-CAM)</p>
          </div>
          <dl className="dc-device-row__facts">
            <div className="dc-fact">
              <dt className="dc-fact__label">Device ID</dt>
              <dd className="dc-fact__value dc-fact__value--id">
                <span>{smartSafe.device_id}</span>
                <button
                  type="button"
                  className="dc-icon-button"
                  onClick={() => handleCopy(smartSafe.device_id)}
                  aria-label="Copy Device ID"
                  title="Copy Device ID"
                >
                  <CopyIcon className="dc-icon-button__glyph" />
                </button>
              </dd>
            </div>
            <div className="dc-fact">
              <dt className="dc-fact__label">Registration Status</dt>
              <dd className="dc-fact__value">
                <StatusBadge {...registrationLabels[smartSafe.registration_status]} />
              </dd>
            </div>
            <div className="dc-fact dc-fact--sync">
              <dt className="dc-fact__label">
                {/* Positioned beside both lines by CSS; a <dl> group may only hold <dt> and <dd>. */}
                <RefreshIcon className="dc-fact__icon" />
                Last Sync (Controller)
              </dt>
              <dd className="dc-fact__value">{lastSyncText(connection, now)}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <div className="dc-device-row dc-device-row--empty">
          <div className="dc-device-row__identity">
            <p className="dc-device-row__name">No SmartSafe registered yet</p>
            <p className="dc-device-row__description">
              {isMaster
                ? 'Register the SmartSafe to get its Device ID, then create a key for each board.'
                : 'The Master account registers the SmartSafe.'}
            </p>
          </div>
          {isMaster && (
            <button type="button" className="button button--primary" onClick={handleRegister} disabled={isRegistering}>
              {isRegistering ? 'Registering…' : 'Register'}
            </button>
          )}
        </div>
      )}

      <p className="settings-notice" role="status">
        {notice}
      </p>
    </section>
  )
}
