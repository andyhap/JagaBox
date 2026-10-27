import { DashboardIcon, NavDotIcon } from '../ui/icons'
import './Sidebar.css'

type NavItem = {
  label: string
  active?: boolean
}

// Only the Dashboard exists so far; other items stay visible without inventing routes.
const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Workspace',
    items: [
      { label: 'Dashboard', active: true },
      { label: 'Monitoring' },
      { label: 'Alerts & Events' },
      { label: 'Camera & Evidence' },
    ],
  },
  {
    title: 'System',
    items: [{ label: 'Settings' }],
  },
]

export function Sidebar() {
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

      <nav className="sidebar__nav" aria-label="Primary">
        {navGroups.map((group) => (
          <div className="sidebar__group" key={group.title}>
            <p className="sidebar__group-title">{group.title}</p>
            <ul className="sidebar__list">
              {group.items.map((item) => (
                <li key={item.label}>
                  {item.active ? (
                    <a className="sidebar__item is-active" href="/" aria-current="page">
                      <DashboardIcon className="sidebar__icon" />
                      {item.label}
                    </a>
                  ) : (
                    <span className="sidebar__item is-disabled" aria-disabled="true">
                      <NavDotIcon className="sidebar__icon" />
                      {item.label}
                      <span className="visually-hidden"> (not available in this preview)</span>
                    </span>
                  )}
                </li>
              ))}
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
