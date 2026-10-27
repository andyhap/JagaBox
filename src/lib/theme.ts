import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

// Keep in sync with the inline script in index.html that applies the theme before first paint.
const STORAGE_KEY = 'smartsafe-theme'
const THEME_EVENT = 'smartsafe:theme'

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange)
  return () => window.removeEventListener(THEME_EVENT, onChange)
}

export function useTheme() {
  return useSyncExternalStore(subscribe, readTheme)
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage can be unavailable (private mode, blocked site data); the theme still applies.
  }
  window.dispatchEvent(new Event(THEME_EVENT))
}

/*
 * Switches theme with a circular reveal anchored at the top-left corner:
 * to dark, the dark view grows out to the bottom-right; to light, the dark view
 * shrinks back ("rolls back") into the top-left. The circle itself is animated by
 * CSS keyframes in index.css, selected by the class set here. Falls back to an
 * instant switch when the View Transitions API is unavailable or the user prefers
 * reduced motion.
 */
export function switchTheme(next: Theme) {
  const root = document.documentElement
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  root.classList.add('theme-switching')

  if (typeof document.startViewTransition !== 'function' || reduceMotion) {
    applyTheme(next)
    requestAnimationFrame(() => root.classList.remove('theme-switching'))
    return
  }

  // Set before starting so the pseudo-elements get their animation on creation.
  const direction = next === 'dark' ? 'theme-reveal' : 'theme-rollback'
  root.classList.remove('theme-reveal', 'theme-rollback')
  root.classList.add(direction)

  const transition = document.startViewTransition(() => applyTheme(next))

  transition.ready.catch(() => {
    // The transition was skipped (e.g. a newer switch started); the theme still applies.
  })

  transition.finished.finally(() => {
    // A newer switch may have started meanwhile; only clean up our own class.
    root.classList.remove(direction)
    if (!root.classList.contains('theme-reveal') && !root.classList.contains('theme-rollback')) {
      root.classList.remove('theme-switching')
    }
  })
}
