import { useState } from 'react'
import type { Copy, ScreenId } from '../content'
import { screenshots } from '../screens'

type PreviewProps = {
  screen: ScreenId
  copy: Copy
  size?: 'large' | 'small'
}

type ImageState = 'loading' | 'loaded' | 'failed'

/*
 * A static screenshot in a light browser frame (handoff section 15). A shimmering
 * skeleton covers the frame until the image has loaded. Without a screenshot, or if it
 * fails to load, the frame says which screen goes there and "Screenshot coming soon";
 * the vector mockups in Figma are never used as a stand-in.
 */
export function Preview({ screen, copy, size = 'large' }: PreviewProps) {
  const { src, sampleData } = screenshots[screen]
  const [imageState, setImageState] = useState<ImageState>('loading')
  const showImage = src !== undefined && imageState !== 'failed'

  return (
    <figure className={`preview preview--${size}`}>
      <div className="preview__bar" aria-hidden="true">
        <span className="preview__dot preview__dot--red" />
        <span className="preview__dot preview__dot--amber" />
        <span className="preview__dot preview__dot--green" />
      </div>
      <div className="preview__body">
        {showImage ? (
          <>
            <img
              className={`preview__image${imageState === 'loaded' ? ' is-loaded' : ''}`}
              src={src}
              alt={copy.screenAlt[screen]}
              loading="lazy"
              decoding="async"
              onLoad={() => setImageState('loaded')}
              onError={() => setImageState('failed')}
              // An image already in the cache can finish before React attaches onLoad.
              ref={(image) => {
                if (image?.complete && image.naturalWidth > 0) setImageState('loaded')
              }}
            />
            {imageState === 'loading' && <span className="skeleton preview__skeleton" aria-hidden="true" />}
            {imageState === 'loaded' && sampleData && <span className="chip chip--sample">{copy.preview.sampleData}</span>}
          </>
        ) : (
          <div className="preview__placeholder">
            <span className="preview__screen">{copy.screens[screen]}</span>
            <span className="preview__soon">{copy.preview.comingSoon}</span>
          </div>
        )}
      </div>
    </figure>
  )
}
