import type { ComponentType, ReactNode } from 'react'
import { useT } from '../../../lib/i18n'
import type { StatusLabel } from './deviceConnectionStatus'

type SectionHeaderProps = {
  id: string
  Icon: ComponentType<{ className?: string }>
  title: string
  subtitle: string
  aside?: ReactNode
}

// One icon per section title; the rows below do not repeat it (handoff sections 5.1 and 6.1).
export function SectionHeader({ id, Icon, title, subtitle, aside }: SectionHeaderProps) {
  return (
    <header className="dc-section__header">
      <span className="dc-section__icon" aria-hidden="true">
        <Icon className="dc-section__glyph" />
      </span>
      <div className="dc-section__heading">
        <h2 className="dc-section__title" id={id}>
          {title}
        </h2>
        <p className="dc-section__subtitle">{subtitle}</p>
      </div>
      {aside}
    </header>
  )
}

// The label carries the meaning; the colour only supports it.
export function StatusBadge({ tone, label }: StatusLabel) {
  const t = useT()
  return <Badge tone={tone} text={t(label)} />
}

// For a label that is already text, such as the firmware PIN indicator.
export function Badge({ tone, text }: { tone: StatusLabel['tone']; text: string }) {
  return (
    <span className={`dc-badge dc-badge--${tone}`}>
      <span className="dc-badge__dot" aria-hidden="true" />
      {text}
    </span>
  )
}
