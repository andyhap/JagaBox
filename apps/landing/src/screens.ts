import type { ScreenId } from './content'
import type { Theme } from './theme'

export type ScreenSources = { light?: string; dark?: string; sampleData: boolean }

/*
 * Screenshots per screen and theme (handoff section 15). Screens without a file show the
 * "Screenshot coming soon" placeholder. To add one, put WebP files about 2880 px
 * wide in public/screens/ and set their paths here, for example
 * dashboard: { light: '/screens/dashboard-light.webp', dark: '/screens/dashboard-dark.webp', sampleData: true }.
 * Each preview shows the file for the site's theme, or the only file a screen has. The hero
 * turns into a light/dark comparison slider once the dashboard has both files.
 * `sampleData` adds the "Sample data" chip, required while a screen shows sample values.
 */
export const screenshots: Record<ScreenId, ScreenSources> = {
  dashboard: { light: '/screens/dashboard-light.webp', dark: '/screens/dashboard-dark.webp', sampleData: true },
  monitoring: { light: '/screens/monitoring-light.webp', dark: '/screens/monitoring-dark.webp', sampleData: true },
  alerts: { light: '/screens/alerts-light.webp', dark: '/screens/alerts-dark.webp', sampleData: true },
  evidence: { light: '/screens/evidence-light.webp', dark: '/screens/evidence-dark.webp', sampleData: true },
  notifications: { light: '/screens/notifications-light.webp', dark: '/screens/notifications-dark.webp', sampleData: true },
  login: { light: '/screens/login-light.webp', dark: '/screens/login-dark.webp', sampleData: false },
}

// The file for the theme, else the other theme's file, else none (placeholder).
export function sourceFor(sources: ScreenSources, theme: Theme): string | undefined {
  return theme === 'dark' ? (sources.dark ?? sources.light) : (sources.light ?? sources.dark)
}

// Both files, or none: the comparison slider needs a light and a dark screenshot.
export function comparePair(sources: ScreenSources): { light: string; dark: string } | undefined {
  return sources.light && sources.dark ? { light: sources.light, dark: sources.dark } : undefined
}

// Comparison slider: where the divider sits, as a percentage of the width from the left.
export const COMPARE_START = 50
const COMPARE_STEP = 5

export function clampPosition(value: number): number {
  return Math.min(100, Math.max(0, value))
}

export function positionFromPointer(clientX: number, left: number, width: number): number {
  return width > 0 ? clampPosition(((clientX - left) / width) * 100) : COMPARE_START
}

// New position for a key, or undefined when the slider does not handle that key.
export function positionForKey(key: string, position: number): number | undefined {
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return clampPosition(position - COMPARE_STEP)
    case 'ArrowRight':
    case 'ArrowUp':
      return clampPosition(position + COMPARE_STEP)
    case 'Home':
      return 0
    case 'End':
      return 100
    default:
      return undefined
  }
}

// An image already in the cache can finish before React attaches onLoad.
export function markIfLoaded(image: HTMLImageElement | null, onLoaded: () => void) {
  if (image?.complete && image.naturalWidth > 0) onLoaded()
}
