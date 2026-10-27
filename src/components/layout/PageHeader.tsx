import { ThemeToggle } from '../ui/ThemeToggle'

type PageHeaderProps = {
  title: string
  subtitle: string
}

export function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div>
        <h1 className="page-header__title">{title}</h1>
        <p className="page-header__subtitle">{subtitle}</p>
      </div>

      <div className="page-header__actions">
        <ThemeToggle />
        <div className="device-chip">
          <div className="device-chip__text">
            <p className="device-chip__name">SmartSafe 01</p>
            <p className="device-chip__meta">Demo device</p>
          </div>
          <span className="device-chip__avatar" aria-hidden="true">
            H
          </span>
        </div>
      </div>
    </header>
  )
}
