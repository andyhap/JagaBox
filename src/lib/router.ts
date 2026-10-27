import { useSyncExternalStore } from 'react'

// Minimal History API router for the few implemented pages; no routing dependency yet.
const NAVIGATE_EVENT = 'smartsafe:navigate'

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange)
  window.addEventListener(NAVIGATE_EVENT, onChange)
  return () => {
    window.removeEventListener('popstate', onChange)
    window.removeEventListener(NAVIGATE_EVENT, onChange)
  }
}

function getPath() {
  return window.location.pathname.replace(/\/+$/, '') || '/'
}

export function useCurrentPath() {
  return useSyncExternalStore(subscribe, getPath)
}

export function navigate(path: string) {
  if (path === getPath()) return
  window.history.pushState(null, '', path)
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
  window.scrollTo({ top: 0 })
}
