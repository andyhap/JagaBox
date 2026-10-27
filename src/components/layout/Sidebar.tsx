import { useLayoutEffect, useRef } from 'react'
import type { MouseEvent } from 'react'
import { navigate } from '../../lib/router'
import { NavIcon } from '../ui/icons'
import './Sidebar.css'

type NavItem = {
  label: string
  // Only implemented pages get a path; the rest stay visible but unavailable.
  path?: string
}

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Dashboard', path: '/' },
      { label: 'Monitoring', path: '/monitoring' },
      { label: 'Alerts & Events', path: '/alerts-events' },
      { label: 'Camera & Evidence', path: '/camera-evidence' },
    ],
  },
  {
    title: 'System',
    items: [{ label: 'Settings' }],
  },
]

type SidebarProps = {
  activePath: string
}

function handleNavClick(event: MouseEvent<HTMLAnchorElement>, path: string) {
  // Let modified clicks (new tab/window) behave like normal links.
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  navigate(path)
}

export function Sidebar({ activePath }: SidebarProps) {
  const navRef = useRef<HTMLElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const hasPlacedRef = useRef(false)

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
  }, [activePath])

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <span className="sidebar__logo" aria-hidden="true">
          S
        </span>
        <div>
          <p className="sidebar__name">SmartSafe</p>
          <p className="sidebar__tagline">IoT security</p>
        </div>
      </div>

      <nav className="sidebar__nav" aria-label="Primary" ref={navRef}>
        <span className="sidebar__indicator" ref={indicatorRef} aria-hidden="true" />
        {navGroups.map((group) => (
          <div className="sidebar__group" key={group.title}>
            <p className="sidebar__group-title">{group.title}</p>
            <ul className="sidebar__list">
              {group.items.map((item) => {
                if (!item.path) {
                  return (
                    <li key={item.label}>
                      <span className="sidebar__item is-disabled" aria-disabled="true">
                        <NavIcon className="sidebar__icon" />
                        {item.label}
                        <span className="visually-hidden"> (not available in this preview)</span>
                      </span>
                    </li>
                  )
                }

                const path = item.path
                const isActive = path === activePath
                return (
                  <li key={item.label}>
                    <a
                      className={`sidebar__item${isActive ? ' is-active' : ''}`}
                      href={path}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={(event) => handleNavClick(event, path)}
                    >
                      <NavIcon className="sidebar__icon" />
                      {item.label}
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
          <span className="sidebar__workspace-dot" aria-hidden="true" />
          Demo workspace
        </p>
        <p className="sidebar__workspace-text">No live device connected</p>
        <p className="sidebar__workspace-note">Design preview only</p>
      </div>
    </aside>
  )
}
