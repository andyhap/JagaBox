import { switchTheme, useTheme } from '../../lib/theme'
import { ThemeIcon } from './icons'

export function ThemeToggle() {
  const theme = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => switchTheme(next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
    >
      <ThemeIcon className="theme-icon" />
    </button>
  )
}
