import type { CSSProperties } from 'react'
import { formatWibDateTime } from '../../../lib/formatTime'
import { useT } from '../../../lib/i18n'
import { uploadStatusLabels } from '../demoData'
import type { DemoEvidence } from '../demoData'
import { SampleFrame } from './SampleFrame'

type EvidenceCardProps = {
  item: DemoEvidence
  index: number
  selected: boolean
  onSelect: (id: string) => void
}

export function EvidenceCard({ item, index, selected, onSelect }: EvidenceCardProps) {
  const t = useT()
  return (
    <li className="evidence-card-item" style={{ '--card-index': index } as CSSProperties}>
      <button
        type="button"
        className={`evidence-card${selected ? ' is-selected' : ''}`}
        aria-pressed={selected}
        onClick={() => onSelect(item.id)}
      >
        <SampleFrame scene={item.scene} status={item.status} caption={t('evidence.sampleFrame')} />
        <span className="evidence-card__title">{t(item.title)}</span>
        <span className="evidence-card__summary">{t(item.summary)}</span>
        <time className="evidence-card__time" dateTime={item.capturedAt}>
          {formatWibDateTime(item.capturedAt, ' · ', t.language)}
        </time>
        <span className="evidence-card__device">{item.device}</span>
        <span className="visually-hidden">
          {t('evidence.uploadStatusHidden', { status: t(uploadStatusLabels[item.status]) })}
        </span>
        <span className="evidence-card__footer">
          <span className="evidence-card__id">{item.id}</span>
          <span className="evidence-card__action" aria-hidden="true">
            {t('evidence.viewDetails')} ↗
          </span>
        </span>
      </button>
    </li>
  )
}
