import { useEffect, useRef, useState } from 'react'
import { GitHubLink } from '../components/GitHubLink'
import { ArrowUpRightIcon, CloseIcon, MenuIcon } from '../components/icons'
import type { Copy, Language } from '../content'

type NavbarProps = {
  copy: Copy
  language: Language
  onLanguageChange: (language: Language) => void
}

const sections = ['home', 'about', 'features', 'demo', 'tech', 'faq'] as const

/*
 * Sticky pill navbar. From 1024px wide all six anchors show; below that (tablet and
 * mobile) they move into a hamburger menu, decided by the project owner on 7 Nov 2026.
 */
export function Navbar({ copy, language, onLanguageChange }: NavbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const navRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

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
      <nav className="navbar" aria-label={copy.nav.label} ref={navRef}>
        <a className="brand" href="#home">
          <img className="brand__logo" src="/logo.svg" alt="" width="34" height="34" />
          <span className="brand__name">JagaBox</span>
        </a>

        <ul className="navbar__links">{links}</ul>

        <div className="navbar__actions">
          <div className="language" role="group" aria-label={copy.nav.language}>
            {(['en', 'id'] as const).map((option, index) => (
              <span key={option} className="language__item">
                {index > 0 && (
                  <span className="language__divider" aria-hidden="true">
                    /
                  </span>
                )}
                <button
                  type="button"
                  className="language__option"
                  lang={option}
                  aria-pressed={language === option}
                  aria-label={option === 'en' ? 'English' : 'Bahasa Indonesia'}
                  onClick={() => onLanguageChange(option)}
                >
                  {option.toUpperCase()}
                </button>
              </span>
            ))}
          </div>

          <GitHubLink className="button button--soft navbar__github" copy={copy.github}>
            {copy.github.label}
            <ArrowUpRightIcon className="button__icon" />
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

        <div className="navbar__menu" id="site-menu" hidden={!isMenuOpen}>
          <ul className="navbar__menu-list">{links}</ul>
        </div>
      </nav>
    </div>
  )
}
