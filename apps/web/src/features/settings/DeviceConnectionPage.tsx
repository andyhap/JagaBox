import { PageHeader } from '../../components/layout/PageHeader'
import { errorMessage } from '../../lib/api/client'
import type { DeviceConnection, SafePinStatus } from '../../lib/api/endpoints'
import { useT } from '../../lib/i18n'
import { useCurrentUser } from '../../lib/session'
import { SettingsTabs } from './components/SettingsTabs'
import { DeviceComponentsSection } from './device-connection/DeviceComponentsSection'
import { formatDeviceTime } from './device-connection/deviceConnectionStatus'
import {
  applyDeviceConnection,
  reloadDeviceConnection,
  useDeviceConnection,
} from './device-connection/deviceConnectionStore'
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

// The data comes from the poll this page shares with the app shell (deviceConnectionStore),
// so the page runs no polling loop of its own. An action reloads it at once, which updates
// the shell too.
function DeviceConnectionContent({ isMaster }: { isMaster: boolean }) {
  const t = useT()
  const { connection, loadedAt, error } = useDeviceConnection()

  if (!connection) {
    return error !== null ? (
      <section className="panel dc-section dc-state" role="alert">
        <p>{t('dc.loadFailed', { error: errorMessage(error, t) })}</p>
        <button type="button" className="button button--primary" onClick={() => reloadDeviceConnection()}>
          {t('common.tryAgain')}
        </button>
      </section>
    ) : (
      <p className="panel dc-section dc-state" role="status">
        {t('dc.loading')}
      </p>
    )
  }

  // The Register and Safe PIN answers show at once; the reload that follows fills in the rest.
  function handlePinSaved(safePin: SafePinStatus) {
    applyDeviceConnection((current) => ({ ...current, safe_pin: safePin }))
  }

  return (
    <>
      {error !== null && (
        <p className="dc-refresh-note" role="status">
          {t('dc.refreshFailed', {
            time: formatDeviceTime(new Date(loadedAt).toISOString(), loadedAt, t),
            error: errorMessage(error, t),
          })}
        </p>
      )}

      <RegisteredDevicesSection
        connection={connection}
        now={loadedAt}
        isMaster={isMaster}
        onRegistered={(registered: DeviceConnection) => applyDeviceConnection(registered)}
        onDeregistered={(deregistered: DeviceConnection) => applyDeviceConnection(deregistered)}
        onStale={reloadDeviceConnection}
      />
      <DeviceComponentsSection connection={connection} now={loadedAt} />
      {isMaster && <ProvisioningSection connection={connection} onChanged={reloadDeviceConnection} />}
      <DiagnosticsSection diagnostics={connection.diagnostics} loadedAt={loadedAt} />
      {isMaster && connection.safe_pin && (
        <SafePinSection
          safePin={connection.safe_pin}
          isRegistered={connection.smart_safe !== null}
          now={loadedAt}
          onSaved={handlePinSaved}
          onStale={reloadDeviceConnection}
        />
      )}
    </>
  )
}
