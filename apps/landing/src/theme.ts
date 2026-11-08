import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

// Keep in sync with the inline script in index.html that applies the theme before first paint.
const STORAGE_KEY = 'jagabox-landing-theme'
const THEME_EVENT = 'jagabox:theme'
const THEME_COLORS: Record<Theme, string> = { light: '#f7f5f8', dark: '#16141a' }

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange)
  return () => window.removeEventListener(THEME_EVENT, onChange)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme)
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage can be blocked (private mode, site data off); the theme still applies.
  }
  window.dispatchEvent(new Event(THEME_EVENT))
}

/*
 * Switches theme with a circle anchored at the top centre of the screen: going dark,
 * the dark view grows out from there; going light, the dark view shrinks back into it.
 * The circle is drawn by CSS keyframes in styles.css, picked by the class set here.
 * Without the View Transitions API, or with reduced motion, it switches at once.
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

  // Set before starting, so the pseudo-elements get their animation as they are created.
  const direction = next === 'dark' ? 'theme-reveal' : 'theme-rollback'
  root.classList.remove('theme-reveal', 'theme-rollback')
  root.classList.add(direction)

  const transition = document.startViewTransition(() => applyTheme(next))
  transition.ready.catch(() => {
    // Skipped, for example by a newer switch; the theme still applies.
  })
  transition.finished.finally(() => {
    // A newer switch may have started meanwhile; only clean up our own class.
    root.classList.remove(direction)
    if (!root.classList.contains('theme-reveal') && !root.classList.contains('theme-rollback')) {
      root.classList.remove('theme-switching')
    }
  })
}
