import { Sidebar } from './components/layout/Sidebar'
import { DashboardPage } from './features/dashboard/DashboardPage'
import './App.css'

function App() {
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main">
        <DashboardPage />
      </main>
    </div>
  )
}

export default App
