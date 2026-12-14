import type { ComponentType, ReactNode } from 'react'

type CardHeaderProps = {
  id: string
  Icon: ComponentType<{ className?: string }>
  title: string
  subtitle: string
  aside?: ReactNode
}

export function CardHeader({ id, Icon, title, subtitle, aside }: CardHeaderProps) {
  return (
    <header className="card-header">
      <span className="card-header__icon" aria-hidden="true">
        <Icon className="card-header__glyph" />
      </span>
      <div className="card-header__heading">
        <h2 className="card-header__title" id={id}>
          {title}
        </h2>
        <p className="card-header__subtitle">{subtitle}</p>
      </div>
      {aside}
    </header>
  )
}
