import { useEffect, useRef, useState } from 'react'
import { BrandLogo } from '../components/BrandLogo'
import { GitHubLink } from '../components/GitHubLink'
import { CloseIcon, GitHubIcon, GlobeIcon, MenuIcon, ThemeIcon } from '../components/icons'
import { switchTheme, useTheme } from '../theme'
import type { Copy, Language } from '../content'

type NavbarProps = {
  copy: Copy
  language: Language
  onLanguageChange: (language: Language) => void
}

const sections = ['home', 'about', 'features', 'demo', 'tech', 'faq'] as const

// How far the page scrolls before the pill shrinks.
const COMPACT_AFTER = 24

/*
 * Sticky pill navbar. From 1024px wide all six anchors show; below that (tablet and
 * mobile) they move into a hamburger menu, decided by the project owner on 7 Nov 2026.
 * Once the page scrolls, the pill shrinks with a springy ease and the JagaBox name folds
 * away behind the logo; every link and button stays (owner request, 2 Dec 2026). It
 * stays full size while the mobile menu is open.
 */
export function Navbar({ copy, language, onLanguageChange }: NavbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const theme = useTheme()
  const navRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      setIsScrolled(window.scrollY > COMPACT_AFTER)
    }
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame !== 0) cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    if (!isMenuOpen) return

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setIsMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setIsMenuOpen(false)
    }
    // The menu only exists below 1024px; widening the window closes it.
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => {
      if (desktop.matches) setIsMenuOpen(false)
    }

    document.addEventListener('keydown', closeOnEscape)
    document.addEventListener('pointerdown', closeOnOutsideClick)
    desktop.addEventListener('change', closeOnDesktop)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      desktop.removeEventListener('change', closeOnDesktop)
    }
  }, [isMenuOpen])

  const links = sections.map((section) => (
    <li key={section}>
      <a className="navbar__link" href={`#${section}`} onClick={() => setIsMenuOpen(false)}>
        {copy.nav[section]}
      </a>
    </li>
  ))

  return (
    <div className="navbar-wrap">
      <nav className={`navbar${isScrolled && !isMenuOpen ? ' is-compact' : ''}`} aria-label={copy.nav.label} ref={navRef}>
        <a className="brand" href="#home">
          <BrandLogo />
          <span className="brand__name">JagaBox</span>
        </a>

        <ul className="navbar__links">{links}</ul>

        <div className="navbar__actions">
          {/* Shows only the current language; pressing it switches to the other one. */}
          <button
            type="button"
            className="language-toggle"
            aria-label={copy.nav.switchLanguage}
            title={copy.nav.switchLanguage}
            onClick={() => onLanguageChange(language === 'en' ? 'id' : 'en')}
          >
            <GlobeIcon className="language-toggle__icon" />
            {/* The key restarts the slide-in each time the language changes. */}
            <span key={language} className="language-toggle__code" aria-hidden="true">
              {language.toUpperCase()}
            </span>
          </button>

          <button
            type="button"
            className="theme-toggle"
            aria-label={theme === 'dark' ? copy.nav.toLight : copy.nav.toDark}
            title={theme === 'dark' ? copy.nav.toLight : copy.nav.toDark}
            onClick={() => switchTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            <ThemeIcon className="theme-icon" />
          </button>

          <GitHubLink className="button button--soft navbar__github" copy={copy.github}>
            <GitHubIcon className="button__icon" />
            {/* On phones only the logo shows; the label stays for screen readers. */}
            <span className="navbar__github-label">{copy.github.label}</span>
          </GitHubLink>

          <button
            type="button"
            className="navbar__menu-button"
            aria-expanded={isMenuOpen}
            aria-controls="site-menu"
            aria-label={isMenuOpen ? copy.nav.closeMenu : copy.nav.openMenu}
            onClick={() => setIsMenuOpen((open) => !open)}
            ref={menuButtonRef}
          >
            {isMenuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>

        {/* Always rendered so it can animate; closed, CSS hides it from focus and screen readers. */}
        <div className={`navbar__menu${isMenuOpen ? ' is-open' : ''}`} id="site-menu">
          <ul className="navbar__menu-list">{links}</ul>
        </div>
      </nav>
    </div>
  )
}
