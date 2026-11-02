import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
// Shared page styles load before page-specific stylesheets so pages can override them.
import './components/layout/Page.css'
import App from './App.tsx'
import { loadSession } from './lib/session'

void loadSession()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
