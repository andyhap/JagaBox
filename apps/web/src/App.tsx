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
import { redirect, useCurrentPath } from './lib/router'
import { loadSession, redirectFor, useSession } from './lib/session'
import './App.css'

type Route = {
  title: string
  Page: ComponentType
  // Auth pages render full-screen without the sidebar shell.
  standalone?: boolean
}

const routes: Record<string, Route> = {
  '/': { title: 'Dashboard', Page: DashboardPage },
  '/monitoring': { title: 'Monitoring', Page: MonitoringPage },
  '/alerts-events': { title: 'Alerts & Events', Page: AlertsEventsPage },
  '/camera-evidence': { title: 'Camera & Evidence', Page: CameraEvidencePage },
  '/settings': { title: 'Settings', Page: SettingsPage },
  '/settings/notifications': { title: 'Notification settings', Page: NotificationSettingsPage },
  '/settings/device-connection': { title: 'Device connection settings', Page: DeviceConnectionPage },
  '/login': { title: 'Sign in', Page: LoginPage, standalone: true },
  '/forgot-password': { title: 'Forgot password', Page: ForgotPasswordPage, standalone: true },
}

// Any other path. Signed-out visitors are still sent to Login first, so an unknown
// address does not reveal anything before sign-in.
const notFound: Route = { title: 'Page not found', Page: NotFoundPage }

function App() {
  const path = useCurrentPath()
  const session = useSession()
  const { title, Page, standalone } = Object.hasOwn(routes, path) ? routes[path] : notFound
  const target = redirectFor(path, session)

  useEffect(() => {
    document.title = `${title} · SmartSafe`
  }, [title])

  useEffect(() => {
    if (target) redirect(target)
  }, [target])

  if (session.status === 'loading') {
    return (
      <div className="session-screen">
        <p role="status">Loading SmartSafe…</p>
      </div>
    )
  }

  if (session.status === 'unavailable') {
    return (
      <div className="session-screen">
        <h1 className="session-screen__title">SmartSafe is unavailable</h1>
        <p role="alert">Your session could not be checked. Try again in a moment.</p>
        <button type="button" className="button button--primary" onClick={() => void loadSession()}>
          Try again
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
        {/* Re-keying remounts the page so its entrance animation replays. */}
        <Page key={path} />
      </main>
    </div>
  )
}

export default App
