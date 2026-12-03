import type { CSSProperties } from 'react'
import type { EvidenceItem } from '../../../lib/api/endpoints'
import { eventTitle, evidenceRef, oldSafeLabel, reasonLabels } from '../../../lib/deviceData'
import { formatWibDateTime } from '../../../lib/formatTime'
import { useT } from '../../../lib/i18n'
import { EvidencePhoto } from './EvidencePhoto'

type EvidenceCardProps = {
  item: EvidenceItem
  index: number
  selected: boolean
  onSelect: (id: string) => void
}

export function EvidenceCard({ item, index, selected, onSelect }: EvidenceCardProps) {
  const t = useT()
  const time = item.captured_at ?? item.received_at
  return (
    <li className="evidence-card-item" style={{ '--card-index': index } as CSSProperties}>
      <button
        type="button"
        className={`evidence-card${selected ? ' is-selected' : ''}`}
        aria-pressed={selected}
        onClick={() => onSelect(item.id)}
      >
        <EvidencePhoto item={item} />
        <span className="evidence-card__title">{t(reasonLabels[item.reason])}</span>
        <span className="evidence-card__summary">
          {item.event ? eventTitle(item.event.code, t) : t('evidence.noneLinked')}
        </span>
        <time className="evidence-card__time" dateTime={time}>
          {formatWibDateTime(time, ' · ', t.language)}
        </time>
        <span className="evidence-card__device">
          {['ESP32-CAM', oldSafeLabel(item.smart_safe, t)].filter(Boolean).join(' · ')}
        </span>
        <span className="evidence-card__footer">
          <span className="evidence-card__id">{evidenceRef(item.ref)}</span>
          <span className="evidence-card__action" aria-hidden="true">
            {t('evidence.viewDetails')} ↗
          </span>
        </span>
      </button>
    </li>
  )
}
