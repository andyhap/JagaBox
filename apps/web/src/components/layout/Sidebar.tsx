import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { useDeviceConnection } from '../../features/settings/device-connection/deviceConnectionStore'
import { shellStatus } from '../../features/settings/device-connection/shellStatus'
import { useT } from '../../lib/i18n'
import type { MessageKey } from '../../lib/i18n'
import { followLink } from '../../lib/router'
import { AlertTriangleIcon, CameraOutlineIcon, CrossIcon, GridIcon, MenuIcon, PulseIcon, SlidersIcon } from '../ui/icons'
import { BrandLogo } from '../ui/BrandLogo'
import './Sidebar.css'

type NavItem = {
  label: MessageKey
  Icon: ComponentType<{ className?: string }>
  // Only implemented pages get a path; the rest stay visible but unavailable.
  path?: string
}

const navGroups: { title: MessageKey; items: NavItem[] }[] = [
  {
    title: 'sidebar.workspace',
    items: [
      { label: 'page.dashboard', Icon: GridIcon, path: '/' },
      { label: 'page.monitoring', Icon: PulseIcon, path: '/monitoring' },
      { label: 'page.alertsEvents', Icon: AlertTriangleIcon, path: '/alerts-events' },
      { label: 'page.cameraEvidence', Icon: CameraOutlineIcon, path: '/camera-evidence' },
    ],
  },
  {
    title: 'sidebar.system',
    items: [{ label: 'page.settings', Icon: SlidersIcon, path: '/settings' }],
  },
]

type SidebarProps = {
  activePath: string
}

export function Sidebar({ activePath }: SidebarProps) {
  const t = useT()
  const { connection, loadedAt } = useDeviceConnection()
  const status = shellStatus(connection, loadedAt, t)
  const navRef = useRef<HTMLElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const hasPlacedRef = useRef(false)
  const sidebarRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  // Touch layouts fold the navigation and status into a menu under the top bar; desktop ignores this.
  const [menuOpen, setMenuOpen] = useState(false)
  // The bar slides away while scrolling down and returns on the way up (touch layouts only).
  const [barHidden, setBarHidden] = useState(false)

  useEffect(() => {
    const touchLayout = window.matchMedia('(max-width: 1023px)')
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - lastY) < 6) return
      setMenuOpen(false)
      setBarHidden(touchLayout.matches && y > lastY && y > 80)
      lastY = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      menuButtonRef.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!sidebarRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuOpen])

  // Slide the shared highlight to the active item. Styles are written directly
  // so the move animates via CSS transitions without extra renders.
  useLayoutEffect(() => {
    const nav = navRef.current
    const indicator = indicatorRef.current
    if (!nav || !indicator) return

    const place = (animate: boolean) => {
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]')
      if (!active) {
        indicator.style.opacity = '0'
        return
      }
      const navRect = nav.getBoundingClientRect()
      const rect = active.getBoundingClientRect()
      indicator.style.transition = animate ? '' : 'none'
      indicator.style.width = `${rect.width}px`
      indicator.style.height = `${rect.height}px`
      indicator.style.transform = `translate(${rect.left - navRect.left}px, ${rect.top - navRect.top}px)`
      indicator.style.opacity = '1'
    }

    place(hasPlacedRef.current)
    hasPlacedRef.current = true

    // Re-place without animation only when the nav really resizes (the observer
    // also fires once on observe, which would otherwise cancel the slide).
    let { width, height } = nav.getBoundingClientRect()
    const observer = new ResizeObserver(() => {
      const next = nav.getBoundingClientRect()
      if (next.width === width && next.height === height) return
      width = next.width
      height = next.height
      place(false)
    })
    observer.observe(nav)
    return () => observer.disconnect()
    // The language changes the item widths, so the highlight is placed again.
  }, [activePath, t])

  return (
    <aside
      className={`sidebar${menuOpen ? ' is-menu-open' : ''}${barHidden && !menuOpen ? ' is-bar-hidden' : ''}`}
      ref={sidebarRef}
    >
      <div className="sidebar__brand">
        <BrandLogo className="sidebar__logo" />
        <div>
          <p className="sidebar__name">SmartSafe</p>
          <p className="sidebar__tagline">{t('sidebar.tagline')}</p>
        </div>
      </div>

      <button
        type="button"
        className="sidebar__menu-button"
        aria-expanded={menuOpen}
        aria-controls={panelId}
        onClick={() => setMenuOpen((open) => !open)}
        ref={menuButtonRef}
      >
        {menuOpen ? <CrossIcon className="sidebar__menu-icon" /> : <MenuIcon className="sidebar__menu-icon" />}
        {t('sidebar.menu')}
      </button>

      <div className="sidebar__panel" id={panelId}>
        <nav className="sidebar__nav" aria-label={t('sidebar.navLabel')} ref={navRef}>
          <span className="sidebar__indicator" ref={indicatorRef} aria-hidden="true" />
          {navGroups.map((group) => (
            <div className="sidebar__group" key={group.title}>
              <p className="sidebar__group-title">{t(group.title)}</p>
              <ul className="sidebar__list">
                {group.items.map((item) => {
                  const { Icon } = item
                  if (!item.path) {
                    return (
                      <li key={item.label}>
                        <span className="sidebar__item is-disabled" aria-disabled="true">
                          <Icon className="sidebar__icon" />
                          {t(item.label)}
                          <span className="visually-hidden">{t('sidebar.notAvailable')}</span>
                        </span>
                      </li>
                    )
                  }

                  const path = item.path
                  // A section stays active on its sub-pages, such as /settings/notifications.
                  const isActive = path === activePath || activePath.startsWith(`${path}/`)
                  return (
                    <li key={item.label}>
                      <a
                        className={`sidebar__item${isActive ? ' is-active' : ''}`}
                        href={path}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={(event) => {
                          followLink(event, path)
                          setMenuOpen(false)
                        }}
                      >
                        <Icon className="sidebar__icon" />
                        <span className="sidebar__label">{t(item.label)}</span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar__workspace">
          <p className="sidebar__workspace-title">
            <span className={`status-dot status-dot--${status.tone}`} aria-hidden="true" />
            {status.sidebarTitle}
          </p>
          <p className="sidebar__workspace-text">{status.sidebarText}</p>
        </div>
      </div>
    </aside>
  )
}
