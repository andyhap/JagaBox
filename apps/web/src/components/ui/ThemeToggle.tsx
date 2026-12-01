import { useT } from '../../lib/i18n'
import { switchTheme, useTheme } from '../../lib/theme'
import { ThemeIcon } from './icons'

export function ThemeToggle() {
  const t = useT()
  const theme = useTheme()
  const next = theme === 'dark' ? 'light' : 'dark'
  const label = t(next === 'dark' ? 'theme.toDark' : 'theme.toLight')

  return (
    <button type="button" className="theme-toggle" onClick={() => switchTheme(next)} aria-label={label} title={label}>
      <ThemeIcon className="theme-icon" />
    </button>
  )
}
