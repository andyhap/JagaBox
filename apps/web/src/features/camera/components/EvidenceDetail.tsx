import { useEffect, useState } from 'react'
import { CardHeader } from '../../../components/layout/CardHeader'
import { CameraIcon } from '../../../components/ui/icons'
import type { EvidenceItem } from '../../../lib/api/endpoints'
import { eventRef, eventTitle, evidenceRef, oldSafeLabel, reasonLabels } from '../../../lib/deviceData'
import { formatNumber } from '../../../lib/formatNumber'
import { formatWibDateTime } from '../../../lib/formatTime'
import { useT } from '../../../lib/i18n'
import { navigate } from '../../../lib/router'
import { EvidencePhoto } from './EvidencePhoto'

type CopyResult = { id: string; ok: boolean }

type EvidenceDetailProps = {
  item: EvidenceItem | null
  /** Shown when nothing is selected: loading, load failed, an empty view, or no selection. */
  emptyText: string
  canDelete: boolean
  onDelete: (item: EvidenceItem) => void
}

export function EvidenceDetail({ item, emptyText, canDelete, onDelete }: EvidenceDetailProps) {
  const t = useT()
  const [copyResult, setCopyResult] = useState<CopyResult | null>(null)

  useEffect(() => {
    if (!copyResult) return
    const timer = window.setTimeout(() => setCopyResult(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copyResult])

  if (!item) {
    return (
      <aside className="panel evidence-detail" aria-labelledby="evidence-detail-title">
        <CardHeader
          id="evidence-detail-title"
          Icon={CameraIcon}
          title={t('evidence.selected')}
          subtitle={t('evidence.noneSelected')}
        />
        <p className="panel__state">{emptyText}</p>
      </aside>
    )
  }

  const reference = evidenceRef(item.ref)
  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(reference)
      setCopyResult({ id: item.id, ok: true })
    } catch {
      setCopyResult({ id: item.id, ok: false })
    }
  }
  // Feedback only belongs to the item it was produced for.
  const copyState = copyResult?.id === item.id ? (copyResult.ok ? 'copied' : 'failed') : 'idle'

  const rows: { id: string; label: string; value: string }[] = [
    { id: 'reference', label: t('evidence.reference'), value: reference },
    {
      id: 'captured',
      label: t('evidence.capturedAt'),
      value: item.captured_at ? formatWibDateTime(item.captured_at, ', ', t.language) : t('evidence.clockNotSynced'),
    },
    { id: 'received', label: t('evidence.receivedAt'), value: formatWibDateTime(item.received_at, ', ', t.language) },
    { id: 'trigger', label: t('evidence.trigger'), value: t(reasonLabels[item.reason]) },
    {
      id: 'device',
      label: t('evidence.sourceDevice'),
      value: ['ESP32-CAM', oldSafeLabel(item.smart_safe, t)].filter(Boolean).join(' · '),
    },
    {
      id: 'related',
      label: t('evidence.relatedEvent'),
      value: item.event ? `${eventTitle(item.event.code, t)} · ${eventRef(item.event.ref)}` : t('evidence.noneLinked'),
    },
    {
      id: 'size',
      label: t('evidence.size'),
      value: t('evidence.sizeValue', { w: item.width, h: item.height, kb: formatNumber(item.byte_size / 1024, 0, t) }),
    },
  ]

  return (
    <aside className="panel evidence-detail" aria-labelledby="evidence-detail-title">
      <CardHeader
        id="evidence-detail-title"
        Icon={CameraIcon}
        title={t('evidence.selected')}
        subtitle={`${t(reasonLabels[item.reason])} · ${reference}`}
      />
      {/* Keyed by item so the content eases in again on each selection. */}
      <div className="evidence-detail__content" key={item.id}>
        <a className="evidence-detail__photo-link" href={item.file_url} target="_blank" rel="noreferrer">
          <EvidencePhoto item={item} />
        </a>

        <dl className="evidence-detail__meta">
          {rows.map((row) => (
            <div key={row.id} className="evidence-detail__row">
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>

        <div className="evidence-detail__actions">
          <button
            type="button"
            className="button button--primary"
            disabled={!item.event}
            onClick={() => item.event && navigate(`/alerts-events?ref=${item.event.ref}&range=90d`)}
          >
            {t('evidence.viewEventLog')}
          </button>
          <button type="button" className="button button--secondary" onClick={copyReference}>
            {copyState === 'copied'
              ? t('evidence.copied')
              : copyState === 'failed'
                ? t('evidence.copyFailed')
                : t('evidence.copyReference')}
          </button>
          {canDelete && (
            <button
              type="button"
              className="button button--danger-soft evidence-detail__delete"
              onClick={() => onDelete(item)}
            >
              {t('evidence.delete')}
            </button>
          )}
        </div>
        <p className="visually-hidden" aria-live="polite">
          {copyState === 'copied'
            ? t('evidence.referenceCopied', { id: reference })
            : copyState === 'failed'
              ? t('evidence.copyFailed')
              : ''}
        </p>
      </div>
    </aside>
  )
}
