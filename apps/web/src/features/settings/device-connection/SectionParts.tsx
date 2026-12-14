import { useT } from '../../../lib/i18n'
import type { StatusLabel } from './deviceConnectionStatus'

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
