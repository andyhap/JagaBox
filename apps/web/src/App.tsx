import { useEffect } from 'react'
import type { ComponentType } from 'react'
import { Sidebar } from './components/layout/Sidebar'
import { AlertsEventsPage } from './features/alerts/AlertsEventsPage'
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage'
import { LoginPage } from './features/auth/LoginPage'
import { CameraEvidencePage } from './features/camera/CameraEvidencePage'
import { DashboardPage } from './features/dashboard/DashboardPage'
import { MonitoringPage } from './features/monitoring/MonitoringPage'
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
  '/login': { title: 'Sign in', Page: LoginPage, standalone: true },
  '/forgot-password': { title: 'Forgot password', Page: ForgotPasswordPage, standalone: true },
}

function App() {
  const currentPath = useCurrentPath()
  const session = useSession()
  // Unknown paths fall back to the Dashboard until a not-found page is designed.
  const path = currentPath in routes ? currentPath : '/'
  const { title, Page, standalone } = routes[path]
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
