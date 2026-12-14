import { useEffect } from 'react'
import type { ComponentType } from 'react'
import { Sidebar } from './components/layout/Sidebar'
import { AlertsEventsPage } from './features/alerts/AlertsEventsPage'
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage'
import { LoginPage } from './features/auth/LoginPage'
import { CameraEvidencePage } from './features/camera/CameraEvidencePage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { MonitoringPage } from './features/monitoring/MonitoringPage'
import { NotFoundPage } from './features/not-found/NotFoundPage'
import { DeviceConnectionPage } from './features/settings/DeviceConnectionPage'
import { NotificationSettingsPage } from './features/settings/NotificationSettingsPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { SettingsLayout } from './features/settings/components/SettingsLayout'
import type { SettingsTab } from './features/settings/components/SettingsTabs'
import { useT } from './lib/i18n'
import type { MessageKey } from './lib/i18n'
import { redirect, useCurrentPath } from './lib/router'
import { loadSession, redirectFor, useSession } from './lib/session'
import './App.css'

type Route = {
  title: MessageKey
  Page: ComponentType
  // Auth pages render full-screen without the sidebar shell.
  standalone?: boolean
  // Settings pages share one layout that stays mounted while the tab changes.
  settingsTab?: SettingsTab
}

const routes: Record<string, Route> = {
  '/': { title: 'page.dashboard', Page: DashboardPage },
  '/monitoring': { title: 'page.monitoring', Page: MonitoringPage },
  '/alerts-events': { title: 'page.alertsEvents', Page: AlertsEventsPage },
  '/camera-evidence': { title: 'page.cameraEvidence', Page: CameraEvidencePage },
  '/settings': { title: 'page.settings', Page: SettingsPage, settingsTab: 'profile' },
  '/settings/notifications': {
    title: 'page.notificationSettings',
    Page: NotificationSettingsPage,
    settingsTab: 'notifications',
  },
  '/settings/device-connection': {
    title: 'page.deviceConnectionSettings',
    Page: DeviceConnectionPage,
    settingsTab: 'device-connection',
  },
  '/login': { title: 'page.signIn', Page: LoginPage, standalone: true },
  '/forgot-password': { title: 'page.forgotPassword', Page: ForgotPasswordPage, standalone: true },
}

// Any other path. Signed-out visitors are still sent to Login first, so an unknown
// address does not reveal anything before sign-in.
const notFound: Route = { title: 'page.notFound', Page: NotFoundPage }

function App() {
  const t = useT()
  const path = useCurrentPath()
  const session = useSession()
  const { title, Page, standalone, settingsTab } = Object.hasOwn(routes, path) ? routes[path] : notFound
  const target = redirectFor(path, session)

  // Follows the language too, so switching it renames the browser tab at once.
  useEffect(() => {
    document.title = `${t(title)} · SmartSafe`
  }, [t, title])

  useEffect(() => {
    if (target) redirect(target)
  }, [target])

  if (session.status === 'loading') {
    return (
      <div className="session-screen">
        <p role="status">{t('shell.loading')}</p>
      </div>
    )
  }

  if (session.status === 'unavailable') {
    return (
      <div className="session-screen">
        <h1 className="session-screen__title">{t('shell.unavailableTitle')}</h1>
        <p role="alert">{t('shell.unavailableText')}</p>
        <button type="button" className="button button--primary" onClick={() => void loadSession()}>
          {t('common.tryAgain')}
        </button>
      </div>
    )
  }

  if (target) return null

  if (standalone) return <Page key={path} />

  return (
    <div className="app-shell">
      <Sidebar activePath={path} />
      <main className="app-main">
        {/* Re-keying remounts the page so its entrance animation replays. Settings keeps its
            layout mounted, so a tab change replays only the content under the tabs. */}
        {settingsTab ? (
          <SettingsLayout key="settings" active={settingsTab}>
            <Page key={path} />
          </SettingsLayout>
        ) : (
          <Page key={path} />
        )}
      </main>
    </div>
  )
}

export default App
