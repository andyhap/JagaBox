import type { Copy, ScreenId } from '../content'
import { screenshots } from '../screens'

type PreviewProps = {
  screen: ScreenId
  copy: Copy
  size?: 'large' | 'small'
}

/*
 * A static screenshot in a light browser frame (handoff section 15). Until the screenshot
 * exists, the frame says which screen goes there and "Screenshot coming soon"; the vector
 * mockups in Figma are never used as a stand-in.
 */
export function Preview({ screen, copy, size = 'large' }: PreviewProps) {
  const { src, sampleData } = screenshots[screen]
  const name = copy.screens[screen]

  return (
    <figure className={`preview preview--${size}`}>
      <div className="preview__bar" aria-hidden="true">
        <span className="preview__dot preview__dot--red" />
        <span className="preview__dot preview__dot--amber" />
        <span className="preview__dot preview__dot--green" />
      </div>
      <div className="preview__body">
        {src ? (
          <>
            <img className="preview__image" src={src} alt={copy.screenAlt[screen]} loading="lazy" decoding="async" />
            {sampleData && <span className="chip chip--sample">{copy.preview.sampleData}</span>}
          </>
        ) : (
          <div className="preview__placeholder">
            <span className="preview__screen">{name}</span>
            <span className="preview__soon">{copy.preview.comingSoon}</span>
          </div>
        )}
      </div>
    </figure>
  )
}
