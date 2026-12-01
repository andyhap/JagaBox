import { useEffect, useState } from 'react'
import { formatWibDateTime } from '../../../lib/formatTime'
import { useT } from '../../../lib/i18n'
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
  const t = useT()
  const [copyResult, setCopyResult] = useState<CopyResult | null>(null)

  useEffect(() => {
    if (!copyResult) return
    const timer = window.setTimeout(() => setCopyResult(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copyResult])

  if (!item) {
    return (
      <aside className="evidence-detail evidence-detail--empty" aria-labelledby="evidence-detail-title">
        <p className="evidence-detail__eyebrow">{t('evidence.selected')}</p>
        <h2 className="evidence-detail__title" id="evidence-detail-title">
          {t('evidence.noneSelected')}
        </h2>
        <p className="evidence-detail__note">{t('evidence.noneSelectedText')}</p>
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

  const rows: { id: string; label: string; value: string }[] = [
    { id: 'captured', label: t('evidence.capturedAt'), value: formatWibDateTime(item.capturedAt, ', ', t.language) },
    { id: 'trigger', label: t('evidence.trigger'), value: t(triggerLabels[item.trigger]) },
    { id: 'device', label: t('evidence.sourceDevice'), value: item.device },
    {
      id: 'status',
      label: t('evidence.uploadStatus'),
      value: t('evidence.statusSample', { status: t(uploadStatusLabels[item.status]) }),
    },
    {
      id: 'related',
      label: t('evidence.relatedEvent'),
      value: item.relatedEvent ? t(item.relatedEvent.label) : t('evidence.noneLinked'),
    },
    { id: 'storage', label: t('evidence.storageKey'), value: item.storageKey ?? t('evidence.notStored') },
  ]

  return (
    <aside className="evidence-detail" aria-labelledby="evidence-detail-title">
      {/* Keyed by item so the content eases in again on each selection. */}
      <div className="evidence-detail__content" key={item.id}>
        <p className="evidence-detail__eyebrow">{t('evidence.selected')}</p>
        <h2 className="evidence-detail__title" id="evidence-detail-title">
          {t(item.title)}
        </h2>
        <p className="evidence-detail__reference">{t('evidence.sampleItem', { id: item.id })}</p>

        <SampleFrame scene={item.scene} caption={t('evidence.sampleFrameLarge')} large />

        <dl className="evidence-detail__meta">
          {rows.map((row) => (
            <div key={row.id} className="evidence-detail__row">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>

        <p className="evidence-detail__note">{t('evidence.storageNote')}</p>

        <div className="evidence-detail__actions">
          <button
            type="button"
            className="button button--primary"
            disabled={!logEvent}
            title={logEvent ? undefined : t('evidence.notInLog')}
            // The log searches the texts in the chosen language, so the link carries the title in it.
            onClick={() => logEvent && navigate(`/alerts-events?q=${encodeURIComponent(t(logEvent.title))}`)}
          >
            {t('evidence.viewEventLog')}
          </button>
          <button type="button" className="button button--ghost" onClick={copyReference}>
            {copyState === 'copied'
              ? t('evidence.copied')
              : copyState === 'failed'
                ? t('evidence.copyFailed')
                : t('evidence.copyReference')}
          </button>
        </div>
        <p className="visually-hidden" aria-live="polite">
          {copyState === 'copied'
            ? t('evidence.referenceCopied', { id: item.id })
            : copyState === 'failed'
              ? t('evidence.copyFailed')
              : ''}
        </p>
      </div>
    </aside>
  )
}
