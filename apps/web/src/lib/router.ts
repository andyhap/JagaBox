import { useSyncExternalStore } from 'react'
import type { MouseEvent } from 'react'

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

// For redirects: Back must not return to the page that redirected.
export function redirect(path: string) {
  window.history.replaceState(null, '', path)
  window.dispatchEvent(new Event(NAVIGATE_EVENT))
  window.scrollTo({ top: 0 })
}

// Click handler for in-app <a href> links; modified clicks (new tab/window) behave like normal links.
export function followLink(event: MouseEvent<HTMLAnchorElement>, path: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  navigate(path)
}
