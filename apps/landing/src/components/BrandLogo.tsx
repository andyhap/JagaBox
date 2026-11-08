import { useTheme } from '../theme'

/*
 * The JagaBox logo. Its letters are dark and vanish on the dark theme, so the dark theme
 * uses the version drawn on its own lavender background, as the dashboard does. The name
 * is always written next to it, so the image itself is decorative.
 */
export function BrandLogo() {
  const theme = useTheme()
  return (
    <img
      className="brand__logo"
      src={theme === 'dark' ? '/logo-with-bg.svg' : '/logo.svg'}
      alt=""
      width="34"
      height="34"
    />
  )
}
