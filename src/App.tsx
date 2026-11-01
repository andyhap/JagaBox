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
import { useCurrentPath } from './lib/router'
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
  // Unknown paths fall back to the Dashboard until a not-found page is designed.
  const path = currentPath in routes ? currentPath : '/'
  const { title, Page, standalone } = routes[path]

  useEffect(() => {
    document.title = `${title} · SmartSafe`
  }, [title])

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
