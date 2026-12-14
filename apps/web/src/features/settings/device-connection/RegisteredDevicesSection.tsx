import { useState } from 'react'
import { CopyIcon, CubeIcon, RefreshIcon, TrashIcon } from '../../../components/ui/icons'
import { registerSmartSafe } from '../../../lib/api/endpoints'
import type { DeviceConnection } from '../../../lib/api/endpoints'
import { ApiRequestError } from '../../../lib/api/client'
import { useT } from '../../../lib/i18n'
import { DeregisterModal } from './DeregisterModal'
import { actionErrorMessage, lastSyncText, registrationLabels } from './deviceConnectionStatus'
import { CardHeader } from '../../../components/layout/CardHeader'
import { StatusBadge } from './SectionParts'

type RegisteredDevicesSectionProps = {
  connection: DeviceConnection
  now: number
  isMaster: boolean
  onRegistered: (connection: DeviceConnection) => void
  onDeregistered: (connection: DeviceConnection) => void
  onStale: () => void
}

export function RegisteredDevicesSection({
  connection,
  now,
  isMaster,
  onRegistered,
  onDeregistered,
  onStale,
}: RegisteredDevicesSectionProps) {
  const t = useT()
  const [notice, setNotice] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [isDeregistering, setIsDeregistering] = useState(false)
  const smartSafe = connection.smart_safe

  async function handleRegister() {
    setIsRegistering(true)
    setNotice(t('dc.registered.registeringNotice'))
    try {
      onRegistered(await registerSmartSafe())
      setNotice(t('dc.registered.done'))
    } catch (error) {
      setNotice(t('dc.registered.failed', { error: actionErrorMessage(error, t) }))
      if (error instanceof ApiRequestError && error.code === 'already_registered') onStale()
    } finally {
      setIsRegistering(false)
    }
  }

  async function handleCopy(deviceId: string) {
    try {
      await navigator.clipboard.writeText(deviceId)
      setNotice(t('dc.registered.idCopied'))
    } catch {
      setNotice(t('dc.registered.copyFailed'))
    }
  }

  return (
    <section className="panel dc-section" aria-labelledby="dc-registered-title">
      <CardHeader
        id="dc-registered-title"
        Icon={CubeIcon}
        title={t('dc.registered.title')}
        subtitle={t('dc.registered.subtitle')}
      />

      {smartSafe ? (
        <div className="card-row dc-device-row">
          <div className="dc-device-row__identity">
            <p className="dc-device-row__name">{smartSafe.name}</p>
            <p className="dc-device-row__description">{t('dc.registered.description')}</p>
          </div>
          <dl className="dc-device-row__facts">
            <div className="dc-fact">
              <dt className="dc-fact__label">{t('dc.registered.deviceId')}</dt>
              <dd className="dc-fact__value dc-fact__value--id">
                <span>{smartSafe.device_id}</span>
                <button
                  type="button"
                  className="dc-icon-button"
                  onClick={() => handleCopy(smartSafe.device_id)}
                  aria-label={t('dc.registered.copyId')}
                  title={t('dc.registered.copyId')}
                >
                  <CopyIcon className="dc-icon-button__glyph" />
                </button>
              </dd>
            </div>
            <div className="dc-fact">
              <dt className="dc-fact__label">{t('dc.registered.status')}</dt>
              <dd className="dc-fact__value">
                <StatusBadge {...registrationLabels[smartSafe.registration_status]} />
              </dd>
            </div>
            <div className="dc-fact dc-fact--sync">
              <dt className="dc-fact__label">
                {/* Positioned beside both lines by CSS; a <dl> group may only hold <dt> and <dd>. */}
                <RefreshIcon className="dc-fact__icon" />
                {t('dc.registered.lastSync')}
              </dt>
              <dd className="dc-fact__value">{lastSyncText(connection, now, t)}</dd>
            </div>
          </dl>
          {isMaster && (
            <button
              type="button"
              className="button button--compact button--danger-soft"
              onClick={() => {
                setNotice('')
                setIsDeregistering(true)
              }}
            >
              <TrashIcon className="button__icon" />
              {t('dc.registered.deregister')}
            </button>
          )}
        </div>
      ) : (
        <div className="card-row dc-device-row">
          <div className="dc-device-row__identity">
            <p className="dc-device-row__name">{t('dc.registered.none')}</p>
            <p className="dc-device-row__description">
              {t(isMaster ? 'dc.registered.noneMaster' : 'dc.registered.noneMember')}
            </p>
          </div>
          {isMaster && (
            <button type="button" className="button button--primary" onClick={handleRegister} disabled={isRegistering}>
              {t(isRegistering ? 'dc.registered.registering' : 'dc.registered.register')}
            </button>
          )}
        </div>
      )}

      <p className="settings-notice" role="status">
        {notice}
      </p>

      {isDeregistering && smartSafe && (
        <DeregisterModal
          deviceId={smartSafe.device_id}
          onClose={() => setIsDeregistering(false)}
          onDeregistered={(next) => {
            setIsDeregistering(false)
            setNotice(t('dc.registered.deregistered', { id: smartSafe.device_id }))
            onDeregistered(next)
          }}
          onStale={onStale}
        />
      )}
    </section>
  )
}
