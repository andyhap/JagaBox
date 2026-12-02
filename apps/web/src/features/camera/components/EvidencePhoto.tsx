import { useState } from 'react'
import type { EvidenceItem } from '../../../lib/api/endpoints'
import { evidenceRef } from '../../../lib/deviceData'
import { useT } from '../../../lib/i18n'

type EvidencePhotoProps = { item: EvidenceItem; large?: boolean }

// The real photo from the authorized file route (JB-018). A file that is gone shows a notice.
export function EvidencePhoto({ item, large = false }: EvidencePhotoProps) {
  const t = useT()
  const [failedId, setFailedId] = useState<string | null>(null)
  const failed = failedId === item.id
  return (
    <div className={`sample-frame evidence-photo${large ? ' evidence-photo--large' : ''}`}>
      {failed ? (
        <span className="evidence-photo__missing">{t('evidence.photoMissing')}</span>
      ) : (
        <img
          className="evidence-photo__img"
          src={item.file_url}
          alt={t('evidence.photoAlt', { id: evidenceRef(item.ref) })}
          width={item.width}
          height={item.height}
          loading="lazy"
          decoding="async"
          onError={() => setFailedId(item.id)}
        />
      )}
    </div>
  )
}
