import { useCallback, useEffect, useState } from 'react'
import { PageHeader } from '../../components/layout/PageHeader'
import { errorMessage } from '../../lib/api/client'
import { fetchDeviceConnection } from '../../lib/api/endpoints'
import type { DeviceConnection, SafePinStatus } from '../../lib/api/endpoints'
import { getT, useT } from '../../lib/i18n'
import { useCurrentUser } from '../../lib/session'
import { SettingsTabs } from './components/SettingsTabs'
import { DeviceComponentsSection } from './device-connection/DeviceComponentsSection'
import { formatDeviceTime, POLL_INTERVAL_MS } from './device-connection/deviceConnectionStatus'
import { DiagnosticsSection } from './device-connection/DiagnosticsSection'
import { ProvisioningSection } from './device-connection/ProvisioningSection'
import { RegisteredDevicesSection } from './device-connection/RegisteredDevicesSection'
import { SafePinSection } from './device-connection/SafePinSection'
import './Settings.css'
import './device-connection/DeviceConnection.css'

// Settings / Device Connection (docs/design/handoffs/settings-device-connection-design-handoff.md,
// docs/system-design/api-contracts.md section 8). The Master also manages Device Keys and the
// safe PIN; a Member sees the three status sections. Hiding sections is a usability choice:
// the API enforces the same split and leaves the Master-only data out of a Member's response.
export function DeviceConnectionPage() {
  const t = useT()
  const user = useCurrentUser()
  if (!user) return null

  const isMaster = user.role === 'master'

  return (
    <div className="page settings device-connection">
      <PageHeader
        title={t('page.settings')}
        subtitle={t(isMaster ? 'dc.subtitleMaster' : 'dc.subtitleMember')}
      />

      <SettingsTabs active="device-connection" />

      <DeviceConnectionContent isMaster={isMaster} />

      <footer className="page-footer">{t('common.footerSettings')}</footer>
    </div>
  )
}

type Snapshot = { connection: DeviceConnection; loadedAt: number }

function DeviceConnectionContent({ isMaster }: { isMaster: boolean }) {
  const t = useT()
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [loadError, setLoadError] = useState('')
  const [loadKey, setLoadKey] = useState(0)

  // Polls every 15 s. A new load (after an action) cancels the one in flight, so an older
  // answer never overwrites a newer one.
  useEffect(() => {
    let isCurrent = true
    let timer: ReturnType<typeof setTimeout> | undefined
    fetchDeviceConnection()
      .then((connection) => {
        if (!isCurrent) return
        setSnapshot({ connection, loadedAt: Date.now() })
        setLoadError('')
      })
      .catch((error: unknown) => {
        if (isCurrent) setLoadError(errorMessage(error, getT()))
      })
      .finally(() => {
        if (isCurrent) timer = setTimeout(() => setLoadKey((key) => key + 1), POLL_INTERVAL_MS)
      })
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [loadKey])

  const reload = useCallback(() => setLoadKey((key) => key + 1), [])

  if (!snapshot) {
    return loadError ? (
      <section className="panel dc-section dc-state" role="alert">
        <p>{t('dc.loadFailed', { error: loadError })}</p>
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            setLoadError('')
            reload()
          }}
        >
          {t('common.tryAgain')}
        </button>
      </section>
    ) : (
      <p className="panel dc-section dc-state" role="status">
        {t('dc.loading')}
      </p>
    )
  }

  const { connection, loadedAt } = snapshot

  function handleRegistered(registered: DeviceConnection) {
    setSnapshot({ connection: registered, loadedAt: Date.now() })
    reload()
  }

  function handlePinSaved(safePin: SafePinStatus) {
    setSnapshot((current) => current && { ...current, connection: { ...current.connection, safe_pin: safePin } })
    reload()
  }

  return (
    <>
      {loadError && (
        <p className="dc-refresh-note" role="status">
          {t('dc.refreshFailed', {
            time: formatDeviceTime(new Date(loadedAt).toISOString(), loadedAt, t),
            error: loadError,
          })}
        </p>
      )}

      <RegisteredDevicesSection
        connection={connection}
        now={loadedAt}
        isMaster={isMaster}
        onRegistered={handleRegistered}
        onStale={reload}
      />
      <DeviceComponentsSection connection={connection} now={loadedAt} />
      {isMaster && <ProvisioningSection connection={connection} onChanged={reload} />}
      <DiagnosticsSection diagnostics={connection.diagnostics} loadedAt={loadedAt} />
      {isMaster && connection.safe_pin && (
        <SafePinSection
          safePin={connection.safe_pin}
          isRegistered={connection.smart_safe !== null}
          now={loadedAt}
          onSaved={handlePinSaved}
          onStale={reload}
        />
      )}
    </>
  )
}
