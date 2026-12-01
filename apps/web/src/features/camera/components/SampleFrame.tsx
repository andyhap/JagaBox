import { useT } from '../../../lib/i18n'
import type { SampleScene, UploadStatus } from '../demoData'
import { uploadStatusLabels } from '../demoData'

type SampleFrameProps = {
  scene: SampleScene
  status?: UploadStatus
  caption: string
  large?: boolean
}

// Drawn placeholder for a camera frame. It is never a real photo, and says so.
export function SampleFrame({ scene, status, caption, large = false }: SampleFrameProps) {
  const t = useT()
  return (
    <div
      className={`sample-frame sample-frame--${scene}${large ? ' sample-frame--large' : ''}`}
      role="img"
      aria-label={t('evidence.frameLabel')}
    >
      <div className="sample-frame__canvas" aria-hidden="true">
        <span className="sample-frame__marker" />
        <span className="sample-frame__object">
          <span className="sample-frame__detail" />
        </span>
        {scene === 'access' && (
          <span className="sample-frame__card">
            <span className="sample-frame__card-dot" />
          </span>
        )}
        <span className="sample-frame__caption">{caption}</span>
      </div>
      {status && (
        <span className={`upload-pill upload-pill--${status}`} aria-hidden="true">
          {t(uploadStatusLabels[status])}
        </span>
      )}
    </div>
  )
}
