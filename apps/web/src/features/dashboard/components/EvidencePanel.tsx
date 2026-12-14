import { CardHeader } from '../../../components/layout/CardHeader'
import { CameraIcon } from '../../../components/ui/icons'
import type { Overview } from '../../../lib/api/endpoints'
import { evidenceRef, oldSafeLabel, reasonLabels } from '../../../lib/deviceData'
import { useT } from '../../../lib/i18n'
import { followLink } from '../../../lib/router'
import { formatDeviceTimeWithAgo } from '../../settings/device-connection/deviceConnectionStatus'

type EvidencePanelProps = { overview: Overview | null; now: number }

export function EvidencePanel({ overview, now }: EvidencePanelProps) {
  const t = useT()
  const photo = overview?.latest_evidence ?? null

  return (
    <section className="panel evidence" aria-labelledby="evidence-title">
      <CardHeader
        id="evidence-title"
        Icon={CameraIcon}
        title={t('dashboard.evidence.title')}
        subtitle={t('dashboard.evidence.subtitle')}
      />

      {photo ? (
        <a
          className="evidence__latest"
          href={`/camera-evidence?ref=${photo.ref}`}
          onClick={(event) => followLink(event, `/camera-evidence?ref=${photo.ref}`)}
        >
          <img
            className="evidence__photo"
            src={photo.file_url}
            alt={t('evidence.photoAlt', { id: evidenceRef(photo.ref) })}
            width={photo.width}
            height={photo.height}
            loading="lazy"
          />
          <span className="evidence__caption">
            {t(reasonLabels[photo.reason])} ·{' '}
            {t('dashboard.evidence.latest', { time: formatDeviceTimeWithAgo(photo.received_at, now, t) })}
            {oldSafeLabel(photo.smart_safe, t) && ` · ${oldSafeLabel(photo.smart_safe, t)}`}
          </span>
        </a>
      ) : (
        <div className="card-row evidence__empty">
          <span className="evidence__icon">
            <CameraIcon />
          </span>
          <h3 className="evidence__title">{t('dashboard.evidence.emptyTitle')}</h3>
          <p className="evidence__text">{t('dashboard.evidence.emptyText')}</p>
        </div>
      )}

      <p className="evidence__note">{t('dashboard.evidence.note')}</p>
    </section>
  )
}
