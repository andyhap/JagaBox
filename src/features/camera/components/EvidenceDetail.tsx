import { useEffect, useState } from 'react'
import { formatWibDateTime } from '../../../lib/formatTime'
import { navigate } from '../../../lib/router'
import { demoLogEvents } from '../../alerts/demoData'
import { triggerLabels, uploadStatusLabels } from '../demoData'
import type { DemoEvidence } from '../demoData'
import { SampleFrame } from './SampleFrame'

type CopyResult = { id: string; ok: boolean }

type EvidenceDetailProps = {
  item: DemoEvidence | null
}

export function EvidenceDetail({ item }: EvidenceDetailProps) {
  const [copyResult, setCopyResult] = useState<CopyResult | null>(null)

  useEffect(() => {
    if (!copyResult) return
    const timer = window.setTimeout(() => setCopyResult(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copyResult])

  if (!item) {
    return (
      <aside className="evidence-detail evidence-detail--empty" aria-labelledby="evidence-detail-title">
        <p className="evidence-detail__eyebrow">Selected evidence</p>
        <h2 className="evidence-detail__title" id="evidence-detail-title">
          No evidence selected
        </h2>
        <p className="evidence-detail__note">Select an item in the gallery to inspect its metadata.</p>
      </aside>
    )
  }

  // "View event log" only links when the sample event log really contains the event.
  const logEvent = demoLogEvents.find((event) => event.id === item.relatedEvent?.logEventId)

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(item.id)
      setCopyResult({ id: item.id, ok: true })
    } catch {
      setCopyResult({ id: item.id, ok: false })
    }
  }
  // Feedback only belongs to the item it was produced for.
  const copyState = copyResult?.id === item.id ? (copyResult.ok ? 'copied' : 'failed') : 'idle'

  const rows: { label: string; value: string }[] = [
    { label: 'Captured at', value: formatWibDateTime(item.capturedAt, ', ') },
    { label: 'Trigger', value: triggerLabels[item.trigger] },
    { label: 'Source device', value: item.device },
    { label: 'Upload status', value: `${uploadStatusLabels[item.status]} · sample` },
    { label: 'Related event', value: item.relatedEvent?.label ?? 'None linked' },
    { label: 'Storage key', value: item.storageKey ?? 'Not stored' },
  ]

  return (
    <aside className="evidence-detail" aria-labelledby="evidence-detail-title">
      {/* Keyed by item so the content eases in again on each selection. */}
      <div className="evidence-detail__content" key={item.id}>
        <p className="evidence-detail__eyebrow">Selected evidence</p>
        <h2 className="evidence-detail__title" id="evidence-detail-title">
          {item.title}
        </h2>
        <p className="evidence-detail__reference">{item.id} · Sample item</p>

        <SampleFrame scene={item.scene} caption="Sample frame — not a real photo" large />

        <dl className="evidence-detail__meta">
          {rows.map((row) => (
            <div key={row.label} className="evidence-detail__row">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>

        <p className="evidence-detail__note">
          Storage key is a sample reference. Real object-storage metadata will come from the backend.
        </p>

        <div className="evidence-detail__actions">
          <button
            type="button"
            className="button button--primary"
            disabled={!logEvent}
            title={logEvent ? undefined : 'This related event is not in the sample event log'}
            onClick={() => logEvent && navigate(`/alerts-events?q=${encodeURIComponent(logEvent.title)}`)}
          >
            View event log
          </button>
          <button type="button" className="button button--ghost" onClick={copyReference}>
            {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy reference'}
          </button>
        </div>
        <p className="visually-hidden" aria-live="polite">
          {copyState === 'copied' ? `Reference ${item.id} copied` : copyState === 'failed' ? 'Copy failed' : ''}
        </p>
      </div>
    </aside>
  )
}
