import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { BrandLogo } from '../components/BrandLogo'
import { GitHubLink } from '../components/GitHubLink'
import { CloseIcon, GitHubIcon, GlobeIcon, MenuIcon, ThemeIcon } from '../components/icons'
import { compactLayout, lengthToPx } from '../navbar'
import { switchTheme, useTheme } from '../theme'
import type { Copy, Language } from '../content'

type NavbarProps = {
  copy: Copy
  language: Language
  onLanguageChange: (language: Language) => void
}

const sections = ['home', 'about', 'features', 'demo', 'tech', 'faq'] as const

// How far the page scrolls before the pill shortens (laptop) or the bar becomes a pill.
const COMPACT_AFTER = 24
// How far the page may scroll with the menu open before the menu closes. A few pixels
// of slack, so a phone's address bar settling does not close it by itself.
const CLOSE_MENU_AFTER = 8

/*
 * Sticky navbar. From 1024px wide all six anchors show; below that (tablet and mobile)
 * they move into a hamburger menu, decided by the project owner on 7 Nov 2026.
 * Laptop with a mouse: once the page scrolls, the pill gets shorter from both sides with a
 * springy ease, keeping its height, the logo, the JagaBox name and the three buttons; the
 * links fade out and come back while the pill is hovered or holds keyboard focus (owner
 * requests, 3 and 14 Dec 2026). Below 1024px the navbar is a plain full-width bar at the top
 * of the page and turns into a full-width pill once the page scrolls, without shrinking
 * (owner request, 14 Dec 2026). Scrolling closes the menu.
 *
 * Performance on phones: the compact state moves things with transforms only (see
 * src/navbar.ts), so scrolling never re-lays out the navbar, and the pill is an opaque
 * surface instead of a backdrop blur, which the browser would redraw on every frame.
 */
export function Navbar({ copy, language, onLanguageChange }: NavbarProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isPointed, setIsPointed] = useState(false)
  const theme = useTheme()
  const navRef = useRef<HTMLElement>(null)
  const brandRef = useRef<HTMLAnchorElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const pillMiddleRef = useRef<HTMLSpanElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  // React re-renders only when the page crosses the threshold, not on every scroll event.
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

  // Measures the compact geometry whenever the layout can change: a resize, another
  // language, the font arriving. It writes CSS variables straight to the element.
  useEffect(() => {
    const nav = navRef.current
    const brand = brandRef.current
    const actions = actionsRef.current
    const pillMiddle = pillMiddleRef.current
    if (!nav || !brand || !actions || !pillMiddle) return

    const measure = () => {
      const navStyle = getComputedStyle(nav)
      const remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      // offset* values ignore transforms, so the compact state never feeds back into this.
      const layout = compactLayout({
        width: nav.offsetWidth,
        paddingStart: brand.offsetLeft,
        paddingEnd: nav.offsetWidth - (actions.offsetLeft + actions.offsetWidth),
        brandWidth: brand.offsetWidth,
        gap: parseFloat(navStyle.columnGap) || 0,
        actionsWidth: actions.offsetWidth,
        middleInset: pillMiddle.offsetLeft,
        targetWidth: lengthToPx(navStyle.getPropertyValue('--navbar-compact-width'), remPx),
      })
      nav.style.setProperty('--navbar-shift', `${layout.shift}px`)
      nav.style.setProperty('--navbar-middle-scale', String(layout.middleScale))
    }

    measure()
    const observer = new ResizeObserver(measure)
    for (const element of [nav, brand, actions]) observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isMenuOpen) return

    // Closing hides the menu, so focus inside it moves back to the menu button.
    const close = () => {
      if (menuRef.current?.contains(document.activeElement)) menuButtonRef.current?.focus({ preventScroll: true })
      setIsMenuOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setIsMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setIsMenuOpen(false)
    }
    const openedAt = window.scrollY
    const closeOnScroll = () => {
      if (Math.abs(window.scrollY - openedAt) > CLOSE_MENU_AFTER) close()
    }
    // The menu only exists below 1024px; widening the window closes it.
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => {
      if (desktop.matches) setIsMenuOpen(false)
    }

    document.addEventListener('keydown', closeOnEscape)
    document.addEventListener('pointerdown', closeOnOutsideClick)
    window.addEventListener('scroll', closeOnScroll, { passive: true })
    desktop.addEventListener('change', closeOnDesktop)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      window.removeEventListener('scroll', closeOnScroll)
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

  // The pointer over the pill opens the shortened laptop pill. Tracked here, not with :hover:
  // a theme switch covers the page with its View Transition, which drops :hover while it
  // runs, and the pill would snap shut and open with every transition paused.
  const onPointerEnter = (event: ReactPointerEvent) => {
    if (event.pointerType !== 'touch') setIsPointed(true)
  }
  const onPointerLeave = () => {
    const root = document.documentElement
    if (!root.classList.contains('theme-switching')) {
      setIsPointed(false)
      return
    }
    // Mid switch: decide once it has ended, from where the pointer is by then.
    const settle = () => {
      if (root.classList.contains('theme-switching')) requestAnimationFrame(settle)
      else setIsPointed(navRef.current?.matches(':hover') ?? false)
    }
    requestAnimationFrame(settle)
  }

  return (
    <div className="navbar-wrap">
      <nav
        className={`navbar${isScrolled ? ' is-scrolled' : ''}${isScrolled && !isMenuOpen ? ' is-compact' : ''}${isPointed ? ' is-pointed' : ''}`}
        aria-label={copy.nav.label}
        ref={navRef}
        onPointerEnter={onPointerEnter}
        onPointerLeave={onPointerLeave}
      >
        {/* The pill's surface: two end caps that slide together around a scaled middle. */}
        <span className="navbar__pill" aria-hidden="true">
          <span className="navbar__pill-middle" ref={pillMiddleRef} />
          <span className="navbar__pill-cap navbar__pill-cap--start" />
          <span className="navbar__pill-cap navbar__pill-cap--end" />
        </span>

        <a className="brand" href="#home" ref={brandRef}>
          <span className="brand__mark">
            <BrandLogo />
          </span>
          <span className="brand__name">JagaBox</span>
        </a>

        <ul className="navbar__links">
          {links}
        </ul>

        <div className="navbar__actions" ref={actionsRef}>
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
        <div className={`navbar__menu${isMenuOpen ? ' is-open' : ''}`} id="site-menu" ref={menuRef}>
          <ul className="navbar__menu-list">{links}</ul>
        </div>
      </nav>
    </div>
  )
}
