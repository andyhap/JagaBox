import { useTheme } from '../../lib/theme'

/*
 * The transparent logo has dark letters that vanish on dark surfaces, so the dark theme
 * shows the version drawn on its own lavender background. It is decorative: the product
 * name is always written next to it or in the heading.
 */
export function BrandLogo({ className }: { className: string }) {
  const theme = useTheme()
  const src = theme === 'dark' ? '/logo-with-bg.svg' : '/logo.svg'
  return <img className={`brand-logo ${className}`} src={src} alt="" />
}
