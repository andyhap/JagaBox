import type { CSSProperties } from 'react'
import { formatWibDateTime } from '../../../lib/formatTime'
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
  return (
    <li className="evidence-card-item" style={{ '--card-index': index } as CSSProperties}>
      <button
        type="button"
        className={`evidence-card${selected ? ' is-selected' : ''}`}
        aria-pressed={selected}
        onClick={() => onSelect(item.id)}
      >
        <SampleFrame scene={item.scene} status={item.status} caption="Sample frame" />
        <span className="evidence-card__title">{item.title}</span>
        <span className="evidence-card__summary">{item.summary}</span>
        <time className="evidence-card__time" dateTime={item.capturedAt}>
          {formatWibDateTime(item.capturedAt)}
        </time>
        <span className="evidence-card__device">{item.device}</span>
        <span className="visually-hidden">Upload status: {uploadStatusLabels[item.status]} (sample).</span>
        <span className="evidence-card__footer">
          <span className="evidence-card__id">{item.id}</span>
          <span className="evidence-card__action" aria-hidden="true">
            View details ↗
          </span>
        </span>
      </button>
    </li>
  )
}
